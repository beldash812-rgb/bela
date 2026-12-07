import React, { useEffect, useState } from 'react';
import { SpeechRateOption, useLanguage } from '../i18n/LanguageContext';
import { TRANSLATION_AUDIT_REGISTRY } from '../i18n';
import { detectVoiceSupport, VoiceCapabilityReport } from '../utils/speech';

export const LanguageConfigModal: React.FC = () => {
  const {
    locale,
    setLocale,
    speechRate,
    setSpeechRate,
    isLanguageModalOpen,
    setIsLanguageModalOpen,
    t,
    linguisticUpdatedAt,
  } = useLanguage();

  const [voiceInfo, setVoiceInfo] = useState<VoiceCapabilityReport>(() => detectVoiceSupport());

  useEffect(() => {
    if (!isLanguageModalOpen) return;
    setVoiceInfo(detectVoiceSupport());
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const handleVoicesChanged = () => setVoiceInfo(detectVoiceSupport());
      window.speechSynthesis.addEventListener?.('voiceschanged', handleVoicesChanged);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', handleVoicesChanged);
    }
  }, [isLanguageModalOpen]);

  if (!isLanguageModalOpen) return null;

  const rates: Array<{ value: SpeechRateOption; label: string }> = [
    { value: 0.75, label: '0.75x' },
    { value: 1, label: '1x' },
    { value: 1.25, label: '1.25x' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('language.title')}
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-3 z-10">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[#0d52b2]">translate</span>
            <h2 className="font-bold text-slate-900 text-base">{t('language.title')}</h2>
          </div>
          <button
            type="button"
            onClick={() => setIsLanguageModalOpen(false)}
            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            {t('common.close')}
          </button>
        </div>

        <div className="p-5 space-y-5">
          <p className="text-xs text-slate-600 leading-relaxed">{t('language.subtitle')}</p>

          {/* Language Selector Cards with Presentation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setLocale('es')}
              className={`text-left p-4 rounded-xl border-2 transition ${
                locale === 'es'
                  ? 'border-[#0d52b2] bg-blue-50/70'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-black px-2 py-0.5 rounded bg-blue-100 text-[#0d52b2]">
                  ES
                </span>
                {locale === 'es' && (
                  <span className="material-symbols-outlined text-[#0d52b2] text-lg">check_circle</span>
                )}
              </div>
              <div className="font-bold text-sm text-slate-900">{t('language.esTitle')}</div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{t('language.esDesc')}</p>
            </button>

            <button
              type="button"
              onClick={() => setLocale('qu-chanka')}
              className={`text-left p-4 rounded-xl border-2 transition ${
                locale === 'qu-chanka'
                  ? 'border-[#0d52b2] bg-blue-50/70'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-black px-2 py-0.5 rounded bg-sky-100 text-sky-800">
                  QU-CH
                </span>
                {locale === 'qu-chanka' && (
                  <span className="material-symbols-outlined text-[#0d52b2] text-lg">check_circle</span>
                )}
              </div>
              <div className="font-bold text-sm text-slate-900">{t('language.quTitle')}</div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{t('language.quDesc')}</p>
            </button>
          </div>

          {/* Voice & Speed Section */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base text-[#0d52b2]">volume_up</span>
                {t('language.voiceSectionTitle')}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-600">
                  {t('language.voiceSpeedLabel')}:
                </span>
                {rates.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setSpeechRate(r.value)}
                    className={`px-2.5 py-1 rounded text-xs font-bold border ${
                      speechRate === r.value
                        ? 'bg-[#0d52b2] text-white border-[#0d52b2]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-start gap-2 text-slate-700">
                <span className="material-symbols-outlined text-sm text-blue-700 mt-0.5">
                  {voiceInfo.esSupported ? 'check_circle' : 'info'}
                </span>
                <span>{t('language.voiceSupportedEs')}</span>
              </div>
              <div
                className={`flex items-start gap-2 rounded-lg p-2.5 border ${
                  voiceInfo.quChankaSupported
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <span className="material-symbols-outlined text-sm mt-0.5">
                  {voiceInfo.quChankaSupported ? 'verified' : 'warning'}
                </span>
                <span>
                  {voiceInfo.quChankaSupported
                    ? t('language.voiceSupportedQu')
                    : t('language.voiceUnsupportedQu')}
                </span>
              </div>
            </div>
          </div>

          {/* Linguistic Validation Transparency */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-xs font-bold text-slate-900">
                {t('language.validationLegendTitle')}
              </h3>
              <span className="text-[11px] font-semibold text-slate-500">
                {t('language.linguisticUpdateLabel')}: {linguisticUpdatedAt}
              </span>
            </div>
            <p className="text-xs text-slate-600">{t('language.validationLegendDesc')}</p>
            <div className="space-y-2 pt-1">
              {TRANSLATION_AUDIT_REGISTRY.map((item) => (
                <div
                  key={item.module}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-slate-800">{item.module}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        item.status === 'validada_base'
                          ? 'bg-sky-100 text-sky-900 border border-sky-200'
                          : 'bg-orange-100 text-orange-900 border border-orange-200'
                      }`}
                    >
                      {item.status === 'validada_base'
                        ? t('asistente.validationTagBase')
                        : t('asistente.validationTagPending')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">{item.note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
