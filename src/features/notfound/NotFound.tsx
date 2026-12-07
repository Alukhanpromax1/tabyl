import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TopBar } from '../../components/TopBar';
import { Page } from '../../components/Page';
import { EmptyHistory } from '../../illustrations';

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <>
      <TopBar />
      <Page className="pt-8 text-center">
        <EmptyHistory className="mx-auto w-52" />
        <h1 className="mt-4 text-[26px]">{t('common.notFoundTitle')}</h1>
        <p className="mt-2 text-muted">{t('common.notFoundText')}</p>
        <Link to="/" className="mt-6 inline-flex min-h-12 items-center rounded-[16px] bg-primary px-6 font-semibold text-on-primary">
          {t('common.home')}
        </Link>
      </Page>
    </>
  );
}
