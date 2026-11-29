import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { authApi, AuthUserData } from '../../api/authApi';

interface GoogleAuthButtonProps {
  onSuccess: (user: AuthUserData) => void;
  onError?: (msg: string) => void;
}

declare global {
  interface Window {
    google?: any;
  }
}

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  onSuccess,
  onError,
}) => {
  const { login } = useAuth();
  const { language } = useLanguage();
  const isAm = language === 'am';
  const clientId = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID as string | undefined;

  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const gsiContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!clientId) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response: { credential?: string }) => {
          if (!response?.credential) return;
          try {
            setLoading(true);
            setNotice(null);
            const { user, tokens } = await authApi.googleAuth({
              credential: response.credential,
            });
            login(user, tokens.accessToken);
            onSuccess(user);
          } catch (err: any) {
            const msg = err.message || 'Google authentication failed';
            if (onError) onError(msg);
            else setNotice(msg);
          } finally {
            setLoading(false);
          }
        },
      });

      if (gsiContainerRef.current) {
        window.google.accounts.id.renderButton(gsiContainerRef.current, {
          theme: 'filled_black',
          size: 'large',
          width: 360,
          text: 'continue_with',
          shape: 'rectangular',
        });
      }
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const scriptId = 'google-gsi-client';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGoogle;
      document.head.appendChild(script);
    }
  }, [clientId]);

  const handleFallbackClick = () => {
    if (!clientId) {
      setNotice(
        isAm
          ? 'በGoogle መግባት የVITE_GOOGLE_CLIENT_ID ውቅር ይጠብቃል'
          : 'Google Sign-In is awaiting VITE_GOOGLE_CLIENT_ID configuration.'
      );
      return;
    }
    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#3A332C]" />
        <span className="flex-shrink mx-3 text-[10px] uppercase tracking-widest text-[#8E7E73]">
          {isAm ? 'ወይም' : 'OR'}
        </span>
        <div className="flex-grow border-t border-[#3A332C]" />
      </div>

      {clientId ? (
        <div className="flex justify-center" ref={gsiContainerRef} />
      ) : (
        <button
          type="button"
          disabled={loading}
          onClick={handleFallbackClick}
          title={
            isAm
              ? 'በGoogle መግባት የVITE_GOOGLE_CLIENT_ID ውቅር ይጠብቃል'
              : 'Google Sign-In awaits VITE_GOOGLE_CLIENT_ID configuration'
          }
          className="w-full py-2.5 px-4 rounded-lg bg-[#0E0B09] hover:bg-[#1D1714] border border-[#3A332C] hover:border-[#D4AF37]/50 text-[#EDE8E3] text-xs font-semibold flex items-center justify-center gap-2.5 transition-all cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.2 14.5 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.7H12z"
            />
          </svg>
          <span>{isAm ? 'በGoogle ይቀጥሉ' : 'Continue with Google'}</span>
        </button>
      )}

      {notice && (
        <p className="text-[11px] text-[#D4AF37] text-center leading-relaxed">
          {notice}
        </p>
      )}
    </div>
  );
};

