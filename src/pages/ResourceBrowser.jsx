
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
  Trash2,
  CreditCard,
  ShieldCheck,
  X,
} from "lucide-react";

import UniversityGrid from "../components/UniversityGrid.jsx";
import PaymentsPanel from "../components/PaymentsPanel.jsx";
import { apiFetch, apiRequest } from "../api.js";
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
  const [currentUser, setCurrentUser] = useState(() => {
    const storedUser =
      localStorage.getItem("freshman_user") ||
      sessionStorage.getItem("freshman_user");

    try {
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  });

  const isAdmin = currentUser?.role === "ADMIN";

  useEffect(() => {
    let cancelled = false;

    async function loadCurrentUser() {
      try {
        const data = await apiRequest("/users/me");

        if (!cancelled && data.user) {
          setCurrentUser(data.user);

          const savedUser = JSON.stringify(data.user);
          if (localStorage.getItem("freshman_token")) {
            localStorage.setItem("freshman_user", savedUser);
          } else {
            sessionStorage.setItem("freshman_user", savedUser);
          }
        }
      } catch (err) {
        console.error("Unable to load current user:", err);
      }
    }

    loadCurrentUser();

    return () => {
      cancelled = true;
    };
  }, []);
  const [selectedUniversity, setSelectedUniversity] = useState(null);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [activeCategory, setActiveCategory] = useState("modules");

  const [courses, setCourses] = useState([]);
  const [resources, setResources] = useState([]);

  const [loadingCourses, setLoadingCourses] = useState(false);
  const [loadingResources, setLoadingResources] = useState(false);

  const [downloadingId, setDownloadingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [paymentView, setPaymentView] = useState(null);
  const [pdfPreview, setPdfPreview] = useState(null);

  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);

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
  async function downloadResource(resource, title) {
    try {
      setError("");
      setDownloadingId(resource.id);

      const response = resource.type
        ? await apiFetch(`/exams/${encodeURIComponent(resource.id)}/content`)
        : await fetch(getFileUrl(resource.fileUrl));

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "The PDF could not be downloaded.");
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

  async function openResource(resource, title) {
    const isFinal = resource.type === "FINAL";
    if (isFinal && !isAdmin && !currentUser?.isPremium) {
      setPaymentView("student");
      return;
    }

    if (resource.type) {
      try {
        setError("");
        const response = await apiFetch(`/exams/${encodeURIComponent(resource.id)}/content`);
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || "The exam could not be opened.");
        }
        const objectUrl = URL.createObjectURL(await response.blob());
        setPdfPreview({ url: objectUrl, title });
      } catch (openError) {
        setError(openError.message || "The exam could not be opened.");
      }
      return;
    }

    const fileUrl = getFileUrl(resource.fileUrl);
    if (fileUrl) window.open(fileUrl, "_blank", "noopener,noreferrer");
  }

  function closePdfPreview() {
    if (pdfPreview) URL.revokeObjectURL(pdfPreview.url);
    setPdfPreview(null);
  }

  async function closePaymentPanel() {
    setPaymentView(null);
    try {
      const data = await apiRequest("/users/me");
      if (data.user) {
        setCurrentUser(data.user);
        const savedUser = JSON.stringify(data.user);
        if (localStorage.getItem("freshman_token")) {
          localStorage.setItem("freshman_user", savedUser);
        } else {
          sessionStorage.setItem("freshman_user", savedUser);
        }
      }
    } catch (refreshError) {
      console.error("Unable to refresh current user:", refreshError);
    }
  }

  async function deleteResource(resource) {
    if (!isAdmin || deletingId) {
      return;
    }

    const category = categories.find((item) => item.id === activeCategory);
    const categoryLabel = category?.label || "resource";
    const title = resource.title || "Untitled resource";

    if (
      !window.confirm(
        `Delete "${title}" from ${categoryLabel}? This will permanently remove its database record and stored PDF.`
      )
    ) {
      return;
    }

    const endpointCategory =
      activeCategory === "modules"
        ? "modules"
        : activeCategory === "notes"
          ? "notes"
          : "exams";

    try {
      setError("");
      setSuccess("");
      setDeletingId(resource.id);

      const result = await apiRequest(
        `/${endpointCategory}/${encodeURIComponent(resource.id)}`,
        { method: "DELETE" }
      );

      setResources((currentResources) =>
        currentResources.filter((item) => item.id !== resource.id)
      );
      setSuccess(result.warning || `${categoryLabel} deleted successfully.`);
    } catch (err) {
      setError(err.message || "Unable to delete this resource.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleUpload(event) {
    event.preventDefault();

    if (!isAdmin) {
      setError("Only administrators can upload files.");
      return;
    }

    if (!selectedCourse || !uploadTitle.trim() || !uploadFile) {
      setError("Please enter a title and select a PDF file.");
      return;
    }

    if (uploadFile.type !== "application/pdf" &&
        !uploadFile.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files are allowed.");
      return;
    }

    const formData = new FormData();
    formData.append("title", uploadTitle.trim());

    let endpoint;

    if (activeCategory === "modules") {
      endpoint = `/modules/course/${selectedCourse.id}`;
    } else if (activeCategory === "notes") {
      endpoint = `/notes/course/${selectedCourse.id}`;
      formData.append("content", "");
    } else if (activeCategory === "mid" || activeCategory === "final") {
      endpoint = `/exams/course/${selectedCourse.id}`;
      formData.append("type", activeCategory === "final" ? "FINAL" : "MID");
      formData.append("year", String(new Date().getFullYear()));
    } else {
      setError("Please select a valid resource category.");
      return;
    }

    formData.append("pdf", uploadFile);

    try {
      setError("");
      setUploading(true);

      await apiRequest(endpoint, {
        method: "POST",
        body: formData,
      });

      setUploadTitle("");
      setUploadFile(null);
      setSuccess("");
      event.target.reset();

      window.location.reload();
    } catch (err) {
      setError(err.message || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  function goBackToCourses() {
    setSelectedCourse(null);
    setResources([]);
    setError("");
    setSuccess("");
  }

  function goBackToUniversities() {
    setSelectedUniversity(null);
    setSelectedCourse(null);
    setCourses([]);
    setResources([]);
    setError("");
    setSuccess("");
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

          <div className="resource-topbar-actions">
            <button type="button" onClick={() => setPaymentView("student")} className="resource-payment-link">
              <CreditCard aria-hidden="true" size={16} />
              Premium & payments
            </button>
            {isAdmin && (
              <button type="button" onClick={() => setPaymentView("admin")} className="resource-payment-link">
                <ShieldCheck aria-hidden="true" size={16} />
                Payment review
              </button>
            )}
            <button type="button" onClick={onLogout} className="resource-logout">
              <LogOut aria-hidden="true" size={16} />
              Log out
            </button>
          </div>
        </header>

        {paymentView ? (
          <PaymentsPanel
            isAdmin={paymentView === "admin"}
            onClose={closePaymentPanel}
          />
        ) : !selectedUniversity ? (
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
                      setSuccess("");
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
                      setSuccess("");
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

            {isAdmin && (
              <form className="resource-upload-form" onSubmit={handleUpload}>
                <h3>Upload resource (Admin)</h3>

                <label htmlFor="resource-upload-title">Resource title</label>
                <input
                  id="resource-upload-title"
                  type="text"
                  value={uploadTitle}
                  onChange={(event) => setUploadTitle(event.target.value)}
                  placeholder="Enter resource title"
                  required
                />

                <label htmlFor="resource-upload-pdf">PDF file</label>
                <input
                  id="resource-upload-pdf"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(event) => setUploadFile(event.target.files?.[0] || null)}
                  required
                />

                <button type="submit" disabled={uploading}>
                  {uploading ? "Uploading..." : "Upload PDF"}
                </button>
              </form>
            )}
            {activeCategory === "final" && (
              <div className="resource-premium-notice">
                <LockKeyhole
                  size={20}
                  aria-hidden="true"
                />

                <p>All FINAL Exams require Premium Lifetime Access. Modules, Notes, and MID Exams remain free.</p>
              </div>
            )}

            {error && (
              <div className="resource-error" role="alert">
                {error}
              </div>
            )}

            {success && (
              <div className="resource-success" role="status">
                {success}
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

                    const fileUrl = resource.type
                      ? resource.contentUrl
                      : getFileUrl(resource.fileUrl);
                    const isFinal = resource.type === "FINAL";
                    const isLocked = isFinal && !isAdmin && !currentUser?.isPremium;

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

                        {!fileUrl && (
                          <p className="resource-no-file">
                            PDF link is not available for this
                            resource yet.
                          </p>
                        )}

                        {(fileUrl || isAdmin) && (
                          <div className="resource-file-actions">
                            {fileUrl && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openResource(resource, title)}
                                  className="resource-action resource-action-primary"
                                >
                                  {isLocked ? "Unlock Premium" : "Open PDF"}
                                  {isLocked ? <LockKeyhole size={16} /> : <ExternalLink size={16} />}
                                </button>

                                {!isFinal && (
                                  <button
                                    type="button"
                                    disabled={
                                      downloadingId === resource.id
                                    }
                                    onClick={() =>
                                      downloadResource(
                                        resource,
                                        title,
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
                              </>
                            )}

                            {isAdmin && (
                              <button
                                type="button"
                                disabled={deletingId !== null}
                                onClick={() => deleteResource(resource)}
                                className="resource-action resource-action-delete"
                              >
                                {deletingId === resource.id ? (
                                  <>
                                    <LoaderCircle
                                      size={16}
                                      className="animate-spin"
                                    />
                                    Deleting...
                                  </>
                                ) : (
                                  <>
                                    <Trash2 size={16} />
                                    Delete resource
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
          </section>
        )}
      </div>
      {pdfPreview && (
        <div className="resource-pdf-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closePdfPreview(); }}>
          <section className="resource-pdf-viewer" role="dialog" aria-modal="true" aria-label={`${pdfPreview.title} PDF viewer`}>
            <header><strong>{pdfPreview.title}</strong><button type="button" onClick={closePdfPreview} aria-label="Close PDF viewer"><X size={20} /></button></header>
            <iframe src={`${pdfPreview.url}#toolbar=0&navpanes=0`} title={`${pdfPreview.title} PDF`} />
          </section>
        </div>
      )}
    </main>
  );
}

export default ResourceBrowser;



