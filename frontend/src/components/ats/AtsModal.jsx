import Icon from '../common/Icon'

export default function AtsModal({ report, onClose, title = 'ATS Resume Audit' }) {
  if (!report) return null

  const score = report.ats_score ?? 0
  const badgeClass =
    score >= 80 ? 'ats-badge-green' : score >= 60 ? 'ats-badge-amber' : 'ats-badge-red'
  const circleBg =
    score >= 80 ? '#16a34a' : score >= 60 ? '#d97706' : '#dc2626'

  const breakdown = report.breakdown || {}

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 'min(640px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <span className="section-kicker">APPLICANT TRACKING SYSTEM</span>
            <h3 style={{ marginTop: '2px' }}>{title}</h3>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        {/* ATS Score Hero Banner */}
        <div className="ats-score-hero">
          <div className="ats-score-circle" style={{ background: circleBg }}>
            <span className="score-num">{score}</span>
            <span className="score-max">/ 100</span>
          </div>
          <div className="ats-score-info">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <h3 style={{ margin: 0 }}>{report.tier || 'ATS Score'}</h3>
              <span className={`ats-badge ${badgeClass}`}>
                {score >= 80 ? '✓ High Match' : score >= 60 ? '⚡ Good Competitor' : '⚠ Low Match'}
              </span>
            </div>
            <p>{report.summary || 'Detailed ATS screening metrics evaluated below.'}</p>
          </div>
        </div>

        {/* Metric Progress Bars */}
        <div className="ats-grid-breakdown">
          <div className="ats-metric-box">
            <div className="ats-metric-top">
              <span>Keywords & Skills</span>
              <span>{breakdown.keywords_score ?? 0}%</span>
            </div>
            <div className="ats-progress-track">
              <div
                className="ats-progress-fill"
                style={{
                  width: `${breakdown.keywords_score ?? 0}%`,
                  background: (breakdown.keywords_score ?? 0) >= 70 ? '#16a34a' : '#d97706',
                }}
              />
            </div>
          </div>

          <div className="ats-metric-box">
            <div className="ats-metric-top">
              <span>Section Completeness</span>
              <span>{breakdown.structure_score ?? 0}%</span>
            </div>
            <div className="ats-progress-track">
              <div
                className="ats-progress-fill"
                style={{
                  width: `${breakdown.structure_score ?? 0}%`,
                  background: (breakdown.structure_score ?? 0) >= 70 ? '#16a34a' : '#d97706',
                }}
              />
            </div>
          </div>

          <div className="ats-metric-box">
            <div className="ats-metric-top">
              <span>Action Verbs & Impact</span>
              <span>{breakdown.action_verbs_score ?? 0}%</span>
            </div>
            <div className="ats-progress-track">
              <div
                className="ats-progress-fill"
                style={{
                  width: `${breakdown.action_verbs_score ?? 0}%`,
                  background: (breakdown.action_verbs_score ?? 0) >= 70 ? '#16a34a' : '#d97706',
                }}
              />
            </div>
          </div>

          <div className="ats-metric-box">
            <div className="ats-metric-top">
              <span>Formatting & Length</span>
              <span>{breakdown.formatting_score ?? 0}%</span>
            </div>
            <div className="ats-progress-track">
              <div
                className="ats-progress-fill"
                style={{
                  width: `${breakdown.formatting_score ?? 0}%`,
                  background: (breakdown.formatting_score ?? 0) >= 70 ? '#16a34a' : '#d97706',
                }}
              />
            </div>
          </div>
        </div>

        {/* Matched and Missing Skills */}
        {report.matched_skills && report.matched_skills.length > 0 && (
          <div className="ats-tag-group">
            <span className="ats-tag-label">Matched Skills ({report.matched_skills.length})</span>
            <div className="ats-tags">
              {report.matched_skills.map(s => (
                <span key={s} className="ats-tag ats-tag-match">
                  <Icon name="check" size={12} /> {s}
                </span>
              ))}
            </div>
          </div>
        )}

        {report.missing_skills && report.missing_skills.length > 0 && (
          <div className="ats-tag-group">
            <span className="ats-tag-label" style={{ color: '#991b1b' }}>
              Missing Job Keywords ({report.missing_skills.length})
            </span>
            <div className="ats-tags">
              {report.missing_skills.map(s => (
                <span key={s} className="ats-tag ats-tag-missing">
                  ✕ {s}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Standard Sections Detected */}
        {report.sections_detected && report.sections_detected.length > 0 && (
          <div className="ats-tag-group">
            <span className="ats-tag-label">Standard Sections Verified</span>
            <div className="ats-tags">
              {report.sections_detected.map(sec => (
                <span key={sec} className="ats-tag ats-tag-detected">
                  ✓ {sec}
                </span>
              ))}
              {report.sections_missing?.map(sec => (
                <span key={sec} className="ats-tag ats-tag-missing">
                  Missing: {sec}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Action Verbs Found */}
        {report.action_verbs_found && report.action_verbs_found.length > 0 && (
          <div className="ats-tag-group">
            <span className="ats-tag-label">
              Action Verbs Detected ({report.action_verbs_found.length}) · {report.metrics_detected_count || 0} Quantified Metrics
            </span>
            <div className="ats-tags">
              {report.action_verbs_found.map(verb => (
                <span key={verb} className="ats-tag ats-tag-verb">
                  {verb}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Strengths and Suggestions */}
        {report.suggestions && report.suggestions.length > 0 && (
          <div className="ats-suggestions-box">
            <strong>💡 ATS Recommendations & Optimization:</strong>
            <ul>
              {report.suggestions.map((sug, idx) => (
                <li key={idx}>{sug}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="button button-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
