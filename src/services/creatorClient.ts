import {
  CreatorSource,
  CreatorResource,
  CreatorResourceVersion,
  GenerateResourceRequest,
} from '../types/creator';
import { apiFetch } from '../utils/csrf';

export class CreatorClient {
  // --- Sources ---

  static async getSources(search?: string): Promise<CreatorSource[]> {
    const params = new URLSearchParams();
    if (search?.trim()) params.set('search', search.trim());
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiFetch(`/api/creator/sources${query}`, {
      method: 'GET',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Failed to fetch sources (${res.status}).`);
    }
    return data.sources || [];
  }

  static async createSource(params: {
    title: string;
    sourceType: 'pdf' | 'url' | 'text';
    content?: string;
    fileName?: string;
    fileSize?: number;
    url?: string;
    fileBase64?: string;
  }): Promise<CreatorSource> {
    const res = await apiFetch('/api/creator/sources', {
      method: 'POST',
      body: JSON.stringify(params),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to create source document.');
    }
    return data.source;
  }

  static async getSource(id: string): Promise<CreatorSource> {
    const res = await apiFetch(`/api/creator/sources/${encodeURIComponent(id)}`, {
      method: 'GET',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to fetch source.');
    }
    return data.source;
  }

  static async deleteSource(id: string): Promise<void> {
    const res = await apiFetch(`/api/creator/sources/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to delete source.');
    }
  }

  // --- Resources ---

  static async getResources(filters?: {
    type?: string;
    subject?: string;
    search?: string;
    status?: string;
  }): Promise<CreatorResource[]> {
    const params = new URLSearchParams();
    if (filters?.type && filters.type !== 'all') params.set('type', filters.type);
    if (filters?.subject && filters.subject !== 'all') params.set('subject', filters.subject);
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    if (filters?.status && filters.status !== 'all') params.set('status', filters.status);

    const queryString = params.toString() ? `?${params.toString()}` : '';
    const res = await apiFetch(`/api/creator/resources${queryString}`, {
      method: 'GET',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Failed to fetch resources (${res.status}).`);
    }
    return data.resources || [];
  }

  static async getResource(id: string): Promise<{
    resource: CreatorResource;
    versions: CreatorResourceVersion[];
  }> {
    const res = await apiFetch(`/api/creator/resources/${encodeURIComponent(id)}`, {
      method: 'GET',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to load resource.');
    }
    return {
      resource: data.resource,
      versions: data.versions || [],
    };
  }

  static async getResourceVersions(id: string): Promise<CreatorResourceVersion[]> {
    const res = await apiFetch(`/api/creator/resources/${encodeURIComponent(id)}/versions`, {
      method: 'GET',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to fetch resource version history.');
    }
    return data.versions || [];
  }

  static async restoreResourceVersion(id: string, versionNumber: number): Promise<{
    resource: CreatorResource;
    versions: CreatorResourceVersion[];
  }> {
    const res = await apiFetch(
      `/api/creator/resources/${encodeURIComponent(id)}/versions/${encodeURIComponent(String(versionNumber))}/restore`,
      {
        method: 'POST',
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to restore resource version.');
    }
    return { resource: data.resource, versions: data.versions || [] };
  }

  static async generateResource(params: GenerateResourceRequest): Promise<CreatorResource> {
    const res = await apiFetch('/api/creator/generate', {
      method: 'POST',
      body: JSON.stringify(params),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Resource synthesis failed (${res.status}).`);
    }
    return data.resource;
  }

  static async updateResource(
    id: string,
    updates: {
      title?: string;
      content?: any;
      tags?: string[];
      difficulty?: any;
      subjectId?: any;
      status?: 'ready' | 'draft' | 'archived';
      isPublic?: boolean;
      changelog?: string;
    }
  ): Promise<CreatorResource> {
    const res = await apiFetch(`/api/creator/resources/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to update resource.');
    }
    return data.resource;
  }

  static async updateResourceWithVersions(
    id: string,
    updates: {
      title?: string;
      content?: any;
      tags?: string[];
      difficulty?: any;
      subjectId?: any;
      status?: 'ready' | 'draft' | 'archived';
      isPublic?: boolean;
      changelog?: string;
    }
  ): Promise<{ resource: CreatorResource; versions: CreatorResourceVersion[] }> {
    const res = await apiFetch(`/api/creator/resources/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to update resource.');
    }
    return {
      resource: data.resource,
      versions: data.versions || [],
    };
  }

  static async deleteResource(id: string): Promise<void> {
    const res = await apiFetch(`/api/creator/resources/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to delete resource.');
    }
  }

  static async addToPractice(id: string): Promise<{
    success: boolean;
    message: string;
    addedCount: number;
    targetSubject: string;
    questions?: any[];
    resourceTitle?: string;
  }> {
    const res = await apiFetch(`/api/creator/resources/${encodeURIComponent(id)}/add-to-practice`, {
      method: 'POST',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to transfer resource to practice.');
    }
    return data;
  }

  static async exportResource(
    id: string,
    format: 'markdown' | 'json' | 'text' = 'markdown'
  ): Promise<{
    exportType: string;
    filename?: string;
    content?: string;
    data?: any;
  }> {
    const res = await apiFetch(`/api/creator/resources/${encodeURIComponent(id)}/export`, {
      method: 'POST',
      body: JSON.stringify({ format }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Export failed.');
    }
    return data;
  }

  static async getQuota(): Promise<{ sources: any; artifacts: any; urls: any }> {
    const res = await apiFetch('/api/creator/quota', {
      method: 'GET',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Failed to fetch quota (${res.status}).`);
    }
    return data.quotas;
  }
}
