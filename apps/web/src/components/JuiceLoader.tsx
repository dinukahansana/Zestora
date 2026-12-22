import { useTranslation } from 'react-i18next';

export function JuiceLoader() {
  const { t } = useTranslation();
  return (
    <div className="juice-loader" role="status">
      <div className="wordmark" aria-hidden="true">
        <i /> <span>Zestora</span>
      </div>
      <div className="juice-level" aria-hidden="true" />
      <span className="sr-only">{t('common.loading')}</span>
    </div>
  );
}
