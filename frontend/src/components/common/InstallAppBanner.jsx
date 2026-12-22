import { useState, useEffect } from 'react';
import { Download, Share, PlusSquare, X, Smartphone, MoreVertical } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

function detectDevice() {
  const ua = window.navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isMobile = isIOS || /Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  return { isIOS, isMobile, isStandalone };
}

export function InstallAppBanner() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => sessionStorage.getItem('cp_install_dismissed') === '1'
  );
  const [{ isIOS, isMobile, isStandalone }] = useState(detectDevice);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (isStandalone || dismissed) return null;

  // Show whenever native prompt is ready OR on any mobile device (Android/iPhone)
  if (!installPrompt && !isMobile) return null;

  const handleInstallClick = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const result = await installPrompt.userChoice;
      if (result.outcome === 'accepted') {
        setInstallPrompt(null);
      }
      return;
    }
    setShowGuideModal(true);
  };

  const handleDismiss = () => {
    sessionStorage.setItem('cp_install_dismissed', '1');
    setDismissed(true);
  };

  return (
    <>
      <div className="bg-[#172B4D] text-white px-3.5 py-2.5 rounded-lg flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-md bg-white/15 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold leading-tight">Install Client Portal App</div>
            <div className="text-[11px] text-white/75 truncate">
              {isIOS ? 'Add to your iPhone Home Screen' : 'Fast app access on your phone'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-white text-[#172B4D] text-xs font-semibold hover:bg-[#F1F5F9] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1 text-white/70 hover:text-white cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Fallback Guide Modal for iPhone Safari or Android In-App Browsers */}
      <Modal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
        title={isIOS ? 'Install on iPhone / iPad' : 'Install on Android Phone'}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#475569] leading-relaxed">
            {isIOS
              ? 'Follow these 2 quick steps in Safari to install Client Portal as an app on your iPhone:'
              : 'Follow these 2 quick steps in Chrome to install Client Portal as an app on your phone:'}
          </p>

          {isIOS ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="w-7 h-7 rounded-md bg-[#172B4D] text-white flex items-center justify-center shrink-0 text-xs font-semibold">
                  1
                </div>
                <div className="text-xs text-[#0F172A] leading-relaxed">
                  Tap the <Share className="w-3.5 h-3.5 inline text-[#172B4D] mx-0.5" />{' '}
                  <strong>Share</strong> button at the bottom of Safari.
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="w-7 h-7 rounded-md bg-[#172B4D] text-white flex items-center justify-center shrink-0 text-xs font-semibold">
                  2
                </div>
                <div className="text-xs text-[#0F172A] leading-relaxed">
                  Scroll down and tap{' '}
                  <PlusSquare className="w-3.5 h-3.5 inline text-[#172B4D] mx-0.5" />{' '}
                  <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="w-7 h-7 rounded-md bg-[#172B4D] text-white flex items-center justify-center shrink-0 text-xs font-semibold">
                  1
                </div>
                <div className="text-xs text-[#0F172A] leading-relaxed">
                  If you opened this inside WhatsApp/Instagram, tap{' '}
                  <MoreVertical className="w-3.5 h-3.5 inline text-[#172B4D]" /> and choose{' '}
                  <strong>Open in Chrome</strong>.
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="w-7 h-7 rounded-md bg-[#172B4D] text-white flex items-center justify-center shrink-0 text-xs font-semibold">
                  2
                </div>
                <div className="text-xs text-[#0F172A] leading-relaxed">
                  In Chrome, tap <MoreVertical className="w-3.5 h-3.5 inline text-[#172B4D]" />{' '}
                  menu → <strong>Install app</strong> (or <strong>Add to Home screen</strong>).
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button size="sm" onClick={() => setShowGuideModal(false)}>
              Got it
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
