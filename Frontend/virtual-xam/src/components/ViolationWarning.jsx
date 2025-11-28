import './ViolationWarning.css';

const ViolationWarning = ({ message, violationCount, maxViolations }) => {
  return (
    <div className="violation-warning-overlay">
      <div className="violation-warning-content">
        <div className="warning-icon">
          {violationCount >= maxViolations ? '❌' : '⚠️'}
        </div>
        <h2 className="warning-title">
          {violationCount >= maxViolations ? 'FINAL WARNING' : `WARNING ${violationCount}/${maxViolations}`}
        </h2>
        <p className="warning-message">{message}</p>
        <div className="warning-progress">
          <div 
            className="warning-progress-bar"
            style={{ width: `${(violationCount / maxViolations) * 100}%` }}
          />
        </div>
        {violationCount >= maxViolations && (
          <p className="warning-submit">Test will be submitted automatically...</p>
        )}
      </div>
    </div>
  );
};

export default ViolationWarning;


