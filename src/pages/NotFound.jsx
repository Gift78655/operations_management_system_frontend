import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="placeholder-page">
      <section className="placeholder-card">
        <span className="section-kicker">404</span>
        <h2>Page not found</h2>
        <p>
          The page you are looking for does not exist in the operations system.
        </p>

        <div className="placeholder-actions">
          <Link to="/" className="btn btn-primary app-btn-primary">
            Go back home
          </Link>
        </div>
      </section>
    </div>
  );
}