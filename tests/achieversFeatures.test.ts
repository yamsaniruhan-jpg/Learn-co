import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { createApp } from '../server';
import { evaluateChemicalReaction, CHEM_REAGENTS } from '../src/data/achieversData';

describe('Achievers RPG, Labs & Arena Integration', () => {
  it('rejects unauthenticated access to protected Achievers endpoints', async () => {
    const app = await createApp();
    const resState = await request(app).get('/api/achievers/state');
    expect(resState.status).toBe(401);

    const resStrike = await request(app).post('/api/achievers/boss-strike').send({ damage: 100 });
    expect(resStrike.status).toBe(401);
  });

  it('supports authenticated RPG lifecycle: class switch, daily chest, shop, boss strike, goals, bounties, vote, raid strike, and sandbox JS', async () => {
    const app = await createApp();
    const email = `achievers-${Date.now()}@example.test`;
    const signup = await request(app)
      .post('/api/auth/signup')
      .send({ email, password: 'Password123!', fullName: 'Achievers Tester' });
    expect(signup.status).toBe(201);
    const token = signup.body.token;

    // 1. State initialization
    const initRes = await request(app)
      .get('/api/achievers/state')
      .set('Authorization', `Bearer ${token}`);
    expect(initRes.status).toBe(200);
    expect(initRes.body.success).toBe(true);
    expect(initRes.body.profile.rpgClass).toBe('Mage');
    expect(initRes.body.globalState.weeklyTopics.length).toBeGreaterThanOrEqual(4);

    // 2. Class change
    const clsRes = await request(app)
      .post('/api/achievers/class')
      .set('Authorization', `Bearer ${token}`)
      .send({ rpgClass: 'Berserker' });
    expect(clsRes.status).toBe(200);
    expect(clsRes.body.profile.rpgClass).toBe('Berserker');

    // 3. Daily chest
    const chestRes = await request(app)
      .post('/api/achievers/daily-chest')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(chestRes.status).toBe(200);
    expect(chestRes.body.profile.gold).toBeGreaterThan(initRes.body.profile.gold);
    expect(chestRes.body.profile.badges).toContain('Daily Devotee');

    // 4. Buy shop item
    const buyRes = await request(app)
      .post('/api/achievers/shop/buy')
      .set('Authorization', `Bearer ${token}`)
      .send({ itemId: 'health-potion' });
    expect(buyRes.status).toBe(200);
    expect(buyRes.body.profile.healthPotions).toBeGreaterThan(initRes.body.profile.healthPotions);

    // 5. Strike solo boss
    const strikeRes = await request(app)
      .post('/api/achievers/boss-strike')
      .set('Authorization', `Bearer ${token}`)
      .send({ damage: 150, category: 'physics' });
    expect(strikeRes.status).toBe(200);
    expect(strikeRes.body.finalDamage).toBeGreaterThanOrEqual(150);

    // 6. Add, toggle & sacrifice goal
    const addGoal = await request(app)
      .post('/api/achievers/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'add', title: 'Complete Vector Integration Set', timeframe: 'daily', category: 'study' });
    expect(addGoal.status).toBe(200);
    const createdGoal = addGoal.body.profile.goals.find((g: any) => g.title === 'Complete Vector Integration Set');
    expect(createdGoal).toBeDefined();

    const toggleGoal = await request(app)
      .post('/api/achievers/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'toggle', id: createdGoal.id });
    expect(toggleGoal.status).toBe(200);
    expect(toggleGoal.body.profile.goals.find((g: any) => g.id === createdGoal.id).completed).toBe(true);

    // 7. Team bounties
    const createBounty = await request(app)
      .post('/api/achievers/bounties')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'create', title: 'Cohort Lab Siege', subject: 'chemistry', targetDamage: 300 });
    expect(createBounty.status).toBe(200);
    const newBounty = createBounty.body.globalState.bounties[0];
    expect(newBounty.title).toBe('Cohort Lab Siege');

    const strikeBounty = await request(app)
      .post('/api/achievers/bounties')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'strike', bountyId: newBounty.id, damage: 150 });
    expect(strikeBounty.status).toBe(200);
    expect(strikeBounty.body.globalState.bounties[0].currentDamage).toBeGreaterThanOrEqual(150);

    // 8. Weekly vote & Global raid strike
    const topicId = initRes.body.globalState.weeklyTopics[0].id;
    const voteRes = await request(app)
      .post('/api/achievers/weekly/vote')
      .set('Authorization', `Bearer ${token}`)
      .send({ topicId });
    expect(voteRes.status).toBe(200);
    expect(voteRes.body.profile.badges).toContain('Weekly Voter');

    const raidRes = await request(app)
      .post('/api/achievers/global/strike')
      .set('Authorization', `Bearer ${token}`)
      .send({ damage: 220 });
    expect(raidRes.status).toBe(200);
    expect(raidRes.body.globalState.raid.currentHp).toBeLessThan(initRes.body.globalState.raid.currentHp);

    // 9. Server-side JS execution is disabled as P0 containment
    const jsRes = await request(app)
      .post('/api/achievers/code-run')
      .set('Authorization', `Bearer ${token}`)
      .send({ language: 'JavaScript', code: 'console.log(6 * 7);' });
    expect(jsRes.status).toBe(503);
    expect(jsRes.body.code).toBe('CODE_EXECUTION_DISABLED');
    expect(jsRes.body.stdout).toBeUndefined();
  });

  it('evaluates chemical reactions cleanly across 35 reagents', () => {
    expect(CHEM_REAGENTS.length).toBeGreaterThanOrEqual(35);

    const goldenRain = evaluateChemicalReaction('KI', 'Pb(NO3)2');
    expect(goldenRain.hasPrecipitate).toBe(true);
    expect(goldenRain.equation).toContain('PbI2');

    const fizz = evaluateChemicalReaction('HCl', 'NaHCO3');
    expect(fizz.hasGasBubbles).toBe(true);
    expect(fizz.equation).toContain('CO2');

    const neutralize = evaluateChemicalReaction('HNO3', 'KOH');
    expect(neutralize.reactionType).toContain('Neutralization');
  });

  it('enforces Studio-Craft opaque UI rules across all Achievers & 3D Lab components', () => {
    const root = process.cwd();
    const achieversDir = path.join(root, 'src/components/achievers');
    const filesToCheck = [
      ...readdirSync(achieversDir).map((f) => path.join(achieversDir, f)),
      path.join(root, 'src/components/simulations/Chemistry3DBeakerLab.tsx'),
      path.join(root, 'src/components/simulations/Physics3DTrajectoryLab.tsx'),
    ];

    for (const file of filesToCheck) {
      const content = readFileSync(file, 'utf8');
      expect(content, `${file} must not use backdrop-blur`).not.toContain('backdrop-blur');
      expect(content, `${file} must not use rounded-3xl`).not.toContain('rounded-3xl');
      expect(content, `${file} must not use bg-gradient-`).not.toContain('bg-gradient-');
      expect(content, `${file} must not call window.alert/open`).not.toMatch(/window\.(alert|open)\s*\(/);
    }
  });
});
