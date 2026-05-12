import { Link } from "react-router-dom";

export default function PlaceholderPage({
  title,
  stage,
  description,
  nextFocus
}) {
  return (
    <div className="placeholder-page">
      <section className="placeholder-card">
        <span className="section-kicker">{stage}</span>
        <h2>{title}</h2>
        <p>{description}</p>

        <div className="placeholder-note">
          <strong>Placeholder for now:</strong>
          <span>{nextFocus}</span>
        </div>

        <div className="placeholder-actions">
          <Link to="/" className="btn btn-outline-secondary app-btn-secondary">
            Back to Home
          </Link>
        </div>
      </section>
    </div>
  );
}