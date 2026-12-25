import { ChartBarIcon } from '@heroicons/react/24/outline';
import { useAdminSession } from '../../components/AdminLayout';
import { ANALYTICS_ROLES } from '../../utils/articlePermissions';

export default function Analytics() {
  const { roles } = useAdminSession();
  const canViewAnalytics = ANALYTICS_ROLES.some((role) => roles.includes(role));

  return (
    <div className="admin-dashboard admin-analytics-page">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">Audience and performance</span>
          <h1>Analytics</h1>
          <p>Verified reader and publishing insights for the editorial team.</p>
        </div>
      </div>

      {!canViewAnalytics ? (
        <section className="admin-panel admin-analytics-unavailable" role="alert">
          <span className="admin-unavailable-mark"><ChartBarIcon aria-hidden="true" /></span>
          <div><h2>Analytics access unavailable</h2><p>Your verified role does not have access to analytics.</p></div>
        </section>
      ) : (
        <section className="admin-panel admin-analytics-unavailable" aria-labelledby="analytics-unavailable-title">
          <span className="admin-unavailable-mark"><ChartBarIcon aria-hidden="true" /></span>
          <div>
            <span className="admin-eyebrow">No verified audience source</span>
            <h2 id="analytics-unavailable-title">Analytics are not connected yet.</h2>
            <p>The existing analytics endpoint returns placeholder values, so this workspace does not display them as real readership data.</p>
          </div>
        </section>
      )}
    </div>
  );
}
