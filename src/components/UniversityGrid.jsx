
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  LoaderCircle,
  SearchX,
} from "lucide-react";
import { apiRequest } from "../api.js";

const accents = [
  "university-accent-emerald",
  "university-accent-navy",
  "university-accent-gold",
  "university-accent-teal",
  "university-accent-slate",
];

export default function UniversityGrid({ onSelectUniversity }) {
  const [universities, setUniversities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadUniversities() {
      try {
        setLoading(true);
        setError("");

        const data = await apiRequest("/universities");

        if (!cancelled) {
          setUniversities(data.universities || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load universities.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadUniversities();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="university-section" aria-labelledby="university-title">
      <div className="university-intro">
        <p className="university-eyebrow">
          <BookOpen aria-hidden="true" size={14} />
          THE ETHIOPIAN STUDENT ARCHIVE
        </p>

        <h2 id="university-title">
          Your campus, <em>your next step.</em>
        </h2>

        <p>
          Choose your university to discover freshman courses, study notes, modules, and past exams.
        </p>

        {loading && (
          <p className="university-loading" role="status">
            <LoaderCircle aria-hidden="true" size={19} className="animate-spin" />
            Finding universities...
          </p>
        )}

        {error && (
          <p className="resource-error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && universities.length === 0 && (
          <div className="university-empty">
            <SearchX aria-hidden="true" size={28} />
            <p>No universities have been added yet. Please check again later.</p>
          </div>
        )}
      </div>

      {!loading && !error && universities.length > 0 && (
        <>
          <div className="university-grid-heading">
            <div>
              <span>START EXPLORING</span>
              <h3>Select your university</h3>
            </div>
            <p>
              <span>{universities.length.toString().padStart(2, "0")}</span>
              {universities.length === 1 ? " university" : " universities"} available
            </p>
          </div>

          <div className="university-grid">
            {universities.map((university, index) => (
              <button
                key={university.id}
                type="button"
                onClick={() => onSelectUniversity?.(university)}
                className="university-card"
              >
                <span className={`university-card-art ${accents[index % accents.length]}`}>
                  <span className="university-card-icon">
                    <GraduationCap aria-hidden="true" size={25} />
                  </span>
                  <span className="university-code">
                    {university.code || "CAMPUS"}
                  </span>
                  <span className="university-art-number">
                    {(index + 1).toString().padStart(2, "0")}
                  </span>
                </span>

                <span className="university-card-info">
                  <span className="university-card-name">{university.name}</span>
                  <span className="university-departments">
                    {university._count?.departments ?? 0} departments
                  </span>
                  <span className="university-explore">
                    Explore campus
                    <ArrowRight aria-hidden="true" size={16} />
                  </span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
