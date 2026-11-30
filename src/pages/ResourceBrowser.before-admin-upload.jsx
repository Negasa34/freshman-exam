
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookText,
  ClipboardList,
  FileText,
  LoaderCircle,
  LockKeyhole,
  ExternalLink,
  Download,
  LogOut,
  GraduationCap,
} from "lucide-react";

import UniversityGrid from "../components/UniversityGrid.jsx";
import { apiRequest } from "../api.js";
import "./ResourceBrowser.css";

const categories = [
  { id: "modules", label: "Modules", icon: BookOpen },
  { id: "notes", label: "Notes", icon: BookText },
  { id: "mid", label: "MID Exams", icon: ClipboardList },
  { id: "final", label: "FINAL Exams", icon: GraduationCap },
];

function getFileUrl(fileUrl) {
  if (!fileUrl) return null;

  if (
    fileUrl.startsWith("http://") ||
    fileUrl.startsWith("https://")
  ) {
    return fileUrl;
  }

  return `http://localhost:5000${
    fileUrl.startsWith("/") ? "" : "/"
  }${fileUrl}`;
}

function ResourceBrowser({ onLogout }) {
  const [selectedUniversity, setSelectedUniversity] = useState(null);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [activeCategory, setActiveCategory] = useState("modules");

  const [courses, setCourses] = useState([]);
  const [resources, setResources] = useState([]);

  const [loadingCourses, setLoadingCourses] = useState(false);
  const [loadingResources, setLoadingResources] = useState(false);

  const [downloadingId, setDownloadingId] = useState(null);
  const [error, setError] = useState("");

  // Load courses for the selected university.
  useEffect(() => {
    if (!selectedUniversity) {
      setCourses([]);
      return;
    }

    let cancelled = false;

    async function loadCourses() {
      try {
        setLoadingCourses(true);
        setError("");

        const data = await apiRequest(
          `/courses?universityId=${encodeURIComponent(
            selectedUniversity.id
          )}`
        );

        if (!cancelled) {
          setCourses(data.courses || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load courses.");
        }
      } finally {
        if (!cancelled) {
          setLoadingCourses(false);
        }
      }
    }

    loadCourses();

    return () => {
      cancelled = true;
    };
  }, [selectedUniversity]);

  // Load resources for the selected course and category.
  useEffect(() => {
    if (!selectedCourse) {
      setResources([]);
      return;
    }

    let cancelled = false;

    async function loadResources() {
      try {
        setLoadingResources(true);
        setError("");
        setResources([]);

        let endpoint = "";

        if (activeCategory === "modules") {
          endpoint = `/modules/course/${selectedCourse.id}`;
        } else if (activeCategory === "notes") {
          endpoint = `/notes/course/${selectedCourse.id}`;
        } else {
          endpoint = `/exams/course/${selectedCourse.id}`;
        }

        const data = await apiRequest(endpoint);

        if (cancelled) return;

        if (activeCategory === "modules") {
          setResources(data.modules || []);
        } else if (activeCategory === "notes") {
          setResources(data.notes || []);
        } else {
          const exams = data.exams || [];
          const requiredType =
            activeCategory === "mid" ? "MID" : "FINAL";

          setResources(
            exams.filter((exam) => exam.type === requiredType)
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load resources.");
        }
      } finally {
        if (!cancelled) {
          setLoadingResources(false);
        }
      }
    }

    loadResources();

    return () => {
      cancelled = true;
    };
  }, [selectedCourse, activeCategory]);

  // Download a PDF as a file.
  async function downloadResource(fileUrl, title, resourceId) {
    try {
      setError("");
      setDownloadingId(resourceId);

      const response = await fetch(fileUrl);

      if (!response.ok) {
        throw new Error("The PDF could not be downloaded.");
      }

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${title.replace(
        /[<>:"/\\|?*\x00-\x1F]/g,
        "_"
      )}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        window.URL.revokeObjectURL(objectUrl);
      }, 1000);
    } catch (err) {
      setError(
        err.message ||
          "Download failed. Please check your connection and try again."
      );
    } finally {
      setDownloadingId(null);
    }
  }

  function goBackToCourses() {
    setSelectedCourse(null);
    setResources([]);
    setError("");
  }

  function goBackToUniversities() {
    setSelectedUniversity(null);
    setSelectedCourse(null);
    setCourses([]);
    setResources([]);
    setError("");
  }

  return (
    <main className="resource-page">
      <div className="resource-shell">
        <header className="resource-topbar">
          <div className="resource-brand">
            <span className="resource-brand-mark">
              <GraduationCap aria-hidden="true" size={22} />
            </span>
            <span>
              <strong>Freshman Exam</strong>
              <small>ETHIOPIAN STUDENT ARCHIVE</small>
            </span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="resource-logout"
          >
            <LogOut aria-hidden="true" size={16} />
            Log out
          </button>
        </header>

        {!selectedUniversity ? (
          <UniversityGrid
            onSelectUniversity={setSelectedUniversity}
          />
        ) : !selectedCourse ? (
          <section>
            <button
              type="button"
              onClick={goBackToUniversities}
              className="resource-back"
            >
              <ArrowLeft size={17} />
              Back to universities
            </button>

            <div className="resource-section-heading">
              <span className="resource-kicker">YOUR UNIVERSITY</span>
              <h2>
                {selectedUniversity.name}
              </h2>

              <p>
                Select a course to explore its learning resources.
              </p>
            </div>

            {loadingCourses && (
              <p className="resource-loading" role="status">
                <LoaderCircle
                  size={20}
                  className="animate-spin"
                />
                Loading courses...
              </p>
            )}

            {!loadingCourses &&
              !error &&
              courses.length === 0 && (
                <div className="resource-empty">
                  <BookOpen
                    size={36}
                    aria-hidden="true"
                  />

                  <h3>
                    No courses available yet
                  </h3>

                  <p>
                    Courses for this university have not been added
                    or linked yet.
                  </p>
                </div>
              )}

            {!loadingCourses && courses.length > 0 && (
              <div className="resource-course-grid">
                {courses.map((course) => (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => {
                      setSelectedCourse(course);
                      setActiveCategory("modules");
                      setError("");
                    }}
                    className="resource-course-card"
                  >
                    <span className="resource-course-icon">
                      <BookOpen aria-hidden="true" size={21} />
                    </span>

                    <h3>
                      {course.name}
                    </h3>

                    <p className="resource-course-code">
                      Course code: {course.code}
                    </p>

                    {course.description && (
                      <p className="resource-course-description">
                        {course.description}
                      </p>
                    )}

                    <span className="resource-course-link">
                      Explore resources <ArrowRight aria-hidden="true" size={15} />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section>
            <button
              type="button"
              onClick={goBackToCourses}
              className="resource-back"
            >
              <ArrowLeft size={17} />
              Back to courses
            </button>

            <div className="resource-section-heading">
              <span className="resource-kicker">
                {selectedUniversity.name}
              </span>

              <h2>
                {selectedCourse.name}
              </h2>

              <p className="resource-course-code">
                Course code: {selectedCourse.code}
              </p>
            </div>

            <div className="resource-category-grid" role="group" aria-label="Resource categories">
              {categories.map((category) => {
                const Icon = category.icon;
                const active =
                  activeCategory === category.id;

                return (
                  <button
                    key={category.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setActiveCategory(category.id);
                      setError("");
                    }}
                    className={`resource-category-tab ${
                      active
                        ? "is-active"
                        : ""
                    }`}
                  >
                    <Icon size={18} />
                    {category.label}
                  </button>
                );
              })}
            </div>

            {activeCategory === "final" && (
              <div className="resource-premium-notice">
                <LockKeyhole
                  size={20}
                  aria-hidden="true"
                />

                <p>
                  FINAL exams are premium resources. You may open
                  available PDFs, but downloading FINAL exams is
                  not available through this interface.
                </p>
              </div>
            )}

            {error && (
              <div className="resource-error" role="alert">
                {error}
              </div>
            )}

            {loadingResources && (
              <p className="resource-loading" role="status">
                <LoaderCircle
                  size={20}
                  className="animate-spin"
                />
                Loading resources...
              </p>
            )}

            {!loadingResources &&
              !error &&
              resources.length === 0 && (
                <div className="resource-empty">
                  <FileText
                    size={36}
                    aria-hidden="true"
                  />

                  <h3>
                    No resources available
                  </h3>

                  <p>
                    No resources have been added to this category
                    for this course yet.
                  </p>
                </div>
              )}

            {!loadingResources &&
              !error &&
              resources.length > 0 && (
                <div className="resource-file-grid">
                  {resources.map((resource) => {
                    const title =
                      resource.title || "Untitled resource";

                    const fileUrl = getFileUrl(resource.fileUrl);
                    const isFinal = resource.type === "FINAL";

                    return (
                      <article
                        key={resource.id}
                        className="resource-file-card"
                      >
                        <div className="resource-file-topline">
                          <span className="resource-file-icon">
                            <FileText aria-hidden="true" size={21} />
                          </span>

                          {isFinal && (
                            <span className="resource-premium-badge">
                              <LockKeyhole size={12} />
                              Premium
                            </span>
                          )}
                        </div>

                        <h3>
                          {title}
                        </h3>

                        {resource.year && (
                          <p className="resource-file-meta">
                            Year: {resource.year}
                          </p>
                        )}

                        {resource.type && (
                          <p className="resource-file-meta">
                            Type: {resource.type}
                          </p>
                        )}

                        {resource.content && (
                          <p className="resource-file-content">
                            {resource.content}
                          </p>
                        )}

                        {fileUrl ? (
                          <div className="resource-file-actions">
                            <a
                              href={fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="resource-action resource-action-primary"
                            >
                              Open PDF
                              <ExternalLink size={16} />
                            </a>

                            {!isFinal && (
                              <button
                                type="button"
                                disabled={
                                  downloadingId === resource.id
                                }
                                onClick={() =>
                                  downloadResource(
                                    fileUrl,
                                    title,
                                    resource.id
                                  )
                                }
                                className="resource-action resource-action-secondary"
                              >
                                {downloadingId === resource.id ? (
                                  <>
                                    <LoaderCircle
                                      size={16}
                                      className="animate-spin"
                                    />
                                    Downloading...
                                  </>
                                ) : (
                                  <>
                                    <Download size={16} />
                                    Download PDF
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        ) : (
                          <p className="resource-no-file">
                            PDF link is not available for this
                            resource yet.
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
          </section>
        )}
      </div>
    </main>
  );
}

export default ResourceBrowser;
