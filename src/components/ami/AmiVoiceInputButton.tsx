import React from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import { useAmiVoiceInput } from '../../hooks/useAmiVoiceInput';

interface AmiVoiceInputButtonProps {
  onTranscript: (text: string) => void;
  onError?: (err: string | null) => void;
  promptHint?: string;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export const AmiVoiceInputButton: React.FC<AmiVoiceInputButtonProps> = ({
  onTranscript,
  onError,
  promptHint,
  disabled = false,
  label,
  className = '',
}) => {
  const {
    isListening,
    isTranscribing,
    micLevel,
    voiceError,
    toggleListening,
  } = useAmiVoiceInput({
    onTranscript: (text) => {
      onError?.(null);
      onTranscript(text);
    },
    promptHint,
  });

  React.useEffect(() => {
    if (voiceError) {
      onError?.(voiceError);
    }
  }, [voiceError, onError]);

  return (
    <button
      type="button"
      disabled={disabled || isTranscribing}
      onClick={toggleListening}
      aria-label={isListening ? 'Stop voice input' : label || 'Speak voice input'}
      title={
        isTranscribing
          ? 'Transcribing speech with Gemini...'
          : isListening
          ? 'Stop recording & transcribe'
          : 'Click to speak your input'
      }
      className={`min-h-[44px] px-3 py-2 rounded-lg border-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed ${
        isListening
          ? 'bg-[#E53935] hover:bg-[#D32F2F] border-[#B71C1C] text-white'
          : isTranscribing
          ? 'bg-[#FEF3C7] dark:bg-[#3A270B] border-[#D97706] text-[#78350F] dark:text-[#FCD34D]'
          : 'bg-[#F3F0FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF]'
      } ${className}`}
    >
      {isTranscribing ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>Transcribing...</span>
        </>
      ) : isListening ? (
        <>
          <Square className="w-3.5 h-3.5 fill-current shrink-0" />
          <span className="tabular-nums">Stop ({micLevel}%)</span>
        </>
      ) : (
        <>
          <Mic className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00] shrink-0" />
          {label ? <span>{label}</span> : <span className="hidden sm:inline">Speak</span>}
        </>
      )}
    </button>
  );
};
