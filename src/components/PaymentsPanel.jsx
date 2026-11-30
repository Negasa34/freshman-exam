import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  CircleCheck,
  CircleX,
  Clock3,
  Copy,
  CreditCard,
  FileImage,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  X,
} from "lucide-react";
import telebirrLogo from "../assets/telebirr-logo.png";
import cbeBirrLogo from "../assets/cbe-birr-logo.png";
import { apiFetch, apiRequest } from "../api.js";
import "./PaymentsPanel.css";

const statusLabels = {
  PENDING: "Pending verification",
  COMPLETED: "Approved",
  FAILED: "Rejected",
};

function formatDate(value) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

async function checkedJson(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}

export default function PaymentsPanel({ isAdmin, onClose }) {
  const [config, setConfig] = useState(null);
  const [status, setStatus] = useState(null);
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyPaymentId, setBusyPaymentId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [receiptPreview, setReceiptPreview] = useState(null);
  const [decision, setDecision] = useState(null);
  const [verifiedExternally, setVerifiedExternally] = useState(false);
  const [adminNote, setAdminNote] = useState("");

  const selectedMethod = config?.paymentMethods?.find(
    (method) => method.paymentMethod === paymentMethod,
  );

  async function loadStudentData() {
    const [paymentConfig, paymentStatus, history] = await Promise.all([
      apiRequest("/payments/config"),
      apiRequest("/payments/status"),
      apiRequest("/payments/history"),
    ]);
    setConfig(paymentConfig);
    setStatus(paymentStatus);
    setPayments(history.payments || []);
  }

  async function loadAdminPayments(filter = statusFilter) {
    const query = filter ? `?status=${encodeURIComponent(filter)}` : "";
    const data = await apiRequest(`/admin/payments${query}`);
    setPayments(data.payments || []);
  }

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        setLoading(true);
        if (isAdmin) {
          const data = await apiRequest(`/admin/payments?status=${statusFilter}`);
          if (mounted) setPayments(data.payments || []);
        } else {
          const [paymentConfig, paymentStatus, history] = await Promise.all([
            apiRequest("/payments/config"),
            apiRequest("/payments/status"),
            apiRequest("/payments/history"),
          ]);
          if (mounted) {
            setConfig(paymentConfig);
            setStatus(paymentStatus);
            setPayments(history.payments || []);
          }
        }
      } catch (loadError) {
        if (mounted) setError(loadError.message || "Unable to load payment information");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, [isAdmin, statusFilter]);

  async function submitPayment(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!paymentMethod) {
      setError("Choose a payment method to continue.");
      return;
    }
    if (!transactionId.trim()) {
      setError("Enter the transaction reference to continue.");
      return;
    }
    if (!receipt) {
      setError("Choose a receipt image to continue.");
      return;
    }
    if (receipt.size > 5 * 1024 * 1024) {
      setError("Receipt image must be 5 MB or smaller.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(receipt.type)) {
      setError("Receipt must be a JPEG, PNG, or WebP image.");
      return;
    }

    const formData = new FormData();
    formData.append("paymentMethod", paymentMethod);
    formData.append("transactionId", transactionId.trim());
    formData.append("senderPhone", senderPhone.trim());
    formData.append("amount", "200");
    formData.append("receipt", receipt);

    try {
      setSubmitting(true);
      const response = await apiFetch("/payments/request", {
        method: "POST",
        body: formData,
      });
      const data = await checkedJson(response);
      setSuccess(data.message);
      setPaymentMethod("");
      setTransactionId("");
      setSenderPhone("");
      setReceipt(null);
      event.currentTarget.reset();
      await loadStudentData();
    } catch (submitError) {
      setError(submitError.message || "Unable to submit payment request.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyAccountNumber(accountNumber) {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setError("");
      setSuccess("Account number copied.");
    } catch (copyError) {
      console.error("Copy payment account number error:", copyError);
      setError("Unable to copy the account number. Please copy it manually.");
    }
  }

  async function showReceipt(payment) {
    setError("");
    try {
      const response = await apiFetch(payment.receiptUrl);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Unable to load receipt image");
      }
      const objectUrl = URL.createObjectURL(await response.blob());
      setReceiptPreview({ url: objectUrl, payment });
    } catch (previewError) {
      setError(previewError.message || "Unable to load receipt image");
    }
  }

  function closeReceipt() {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview.url);
    setReceiptPreview(null);
  }

  async function decidePayment(event) {
    event.preventDefault();
    if (!decision) return;
    setError("");
    setSuccess("");
    try {
      setBusyPaymentId(decision.id);
      const action = decision.action === "approve" ? "approve" : "reject";
      const data = await apiRequest(`/admin/payments/${encodeURIComponent(decision.id)}/${action}`, {
        method: "PATCH",
        body: JSON.stringify({
          adminNote,
          ...(action === "approve" ? { verifiedExternally } : {}),
        }),
      });
      setSuccess(data.message);
      setDecision(null);
      setAdminNote("");
      setVerifiedExternally(false);
      await loadAdminPayments();
    } catch (decisionError) {
      setError(decisionError.message || "Unable to update payment status");
    } finally {
      setBusyPaymentId(null);
    }
  }

  const title = isAdmin ? "Payment verification" : "Premium lifetime access";

  return (
    <section className="payment-panel" aria-labelledby="payment-panel-title">
      <div className="payment-panel-heading">
        <button type="button" className="payment-back" onClick={onClose} aria-label="Back to resources">
          <ArrowLeft size={17} />
        </button>
        <div>
          <span className="payment-kicker">FRESHMAN EXAM · {isAdmin ? "ADMINISTRATION" : "PAYMENTS"}</span>
          <h2 id="payment-panel-title">{title}</h2>
        </div>
        {isAdmin ? <ShieldCheck className="payment-heading-icon" size={25} /> : <CreditCard className="payment-heading-icon" size={25} />}
      </div>

      {error && <div className="payment-alert payment-alert-error" role="alert">{error}</div>}
      {success && <div className="payment-alert payment-alert-success" role="status">{success}</div>}

      {loading ? (
        <p className="payment-loading" role="status"><LoaderCircle size={18} className="payment-spin" /> Loading payment details...</p>
      ) : isAdmin ? (
        <>
          <p className="payment-admin-guidance">
            Verify each transaction against the official account records for the selected payment method. A screenshot alone is not proof of payment.
          </p>
          <label className="payment-filter-label" htmlFor="payment-status-filter">Payment status</label>
          <select
            id="payment-status-filter"
            className="payment-filter"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="PENDING">Pending payments</option>
            <option value="COMPLETED">Approved payments</option>
            <option value="FAILED">Rejected payments</option>
          </select>
          {payments.length === 0 ? (
            <div className="payment-empty"><FileImage size={24} /><p>No {statusLabels[statusFilter]?.toLowerCase()} requests.</p></div>
          ) : (
            <div className="payment-admin-list">
              {payments.map((payment) => (
                <article className="payment-admin-row" key={payment.id}>
                  <div className="payment-admin-main">
                    <div className="payment-admin-person">
                      <strong>{payment.user?.name || "Unknown student"}</strong>
                      <span>{payment.user?.email}</span>
                    </div>
                    <span className={`payment-status payment-status-${payment.status.toLowerCase()}`}>
                      {payment.status === "PENDING" ? <Clock3 size={14} /> : payment.status === "COMPLETED" ? <CircleCheck size={14} /> : <CircleX size={14} />}
                      {statusLabels[payment.status]}
                    </span>
                  </div>
                  <dl className="payment-details-grid">
                    <div><dt>Amount</dt><dd>{payment.amount} {payment.currency}</dd></div>
                    <div><dt>{payment.paymentMethod === "CBE" ? "CBE transaction reference" : "Telebirr transaction reference"}</dt><dd>{payment.transactionId}</dd></div>
                    <div><dt>Payment method</dt><dd>{payment.paymentMethod || "Legacy payment"}</dd></div>
                    <div><dt>Sender phone</dt><dd>{payment.senderPhone || "Not provided"}</dd></div>
                    <div><dt>Submitted</dt><dd>{formatDate(payment.createdAt)}</dd></div>
                  </dl>
                  {payment.adminNote && <p className="payment-admin-note"><strong>Admin note:</strong> {payment.adminNote}</p>}
                  <div className="payment-row-actions">
                    <button type="button" className="payment-button payment-button-muted" onClick={() => showReceipt(payment)}>View receipt</button>
                    {payment.status === "PENDING" && (
                      <>
                        <button type="button" className="payment-button payment-button-approve" onClick={() => { setDecision({ id: payment.id, action: "approve", paymentMethod: payment.paymentMethod }); setVerifiedExternally(false); setAdminNote(""); }}>
                          <Check size={15} /> Approve
                        </button>
                        <button type="button" className="payment-button payment-button-reject" onClick={() => { setDecision({ id: payment.id, action: "reject" }); setAdminNote(""); }}>
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="payment-offer">
            <div className="payment-offer-icon"><LockKeyhole size={21} /></div>
            <div>
              <span>ONE-TIME PAYMENT</span>
              <h3>Premium Lifetime Access</h3>
              <p>All current and future FINAL Exams. Modules, Notes, and MID Exams remain free.</p>
            </div>
            <strong className="payment-price">200 <small>ETB</small></strong>
          </div>

          {status?.isPremium && <div className="payment-alert payment-alert-success" role="status">Lifetime Premium access is active for this account.</div>}

          <ol className="payment-instructions">
            <li>Choose one payment method and transfer exactly <strong>200 ETB</strong> to its account.</li>
            <li>Enter the transaction/reference ID shown by your payment provider.</li>
            <li>Upload a clear receipt image. Admins verify the transaction independently before approval.</li>
          </ol>

          {!status?.isPremium && (
            <form className="payment-request-form" onSubmit={submitPayment}>
              <fieldset className="payment-method-options">
                <legend>Choose one payment method</legend>
                <div className="payment-method-cards">
                  {(config?.paymentMethods || []).map((method) => (
                    <label
                      className={`payment-method-card${paymentMethod === method.paymentMethod ? " is-selected" : ""}`}
                      key={method.paymentMethod}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={method.paymentMethod}
                        checked={paymentMethod === method.paymentMethod}
                        onChange={(event) => setPaymentMethod(event.target.value)}
                        required
                      />
                      <img
                        className={`payment-method-logo payment-method-logo-${method.paymentMethod.toLowerCase()}`}
                        src={method.paymentMethod === "CBE" ? cbeBirrLogo : telebirrLogo}
                        alt={`${method.name} logo`}
                      />
                      <span className="payment-method-card-content">
                        <strong>{method.name}</strong>
                        <span>{method.accountLabel}</span>
                        <b>{method.accountNumber}</b>
                        <span>{method.accountHolder}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {selectedMethod && (
                <div className="payment-selected-details">
                  <div>
                    <span>Selected method</span><strong>{selectedMethod.name}</strong>
                    <span>{selectedMethod.accountLabel}</span><strong>{selectedMethod.accountNumber}</strong>
                    <span>Account holder</span><strong>{selectedMethod.accountHolder}</strong>
                    <span>Amount</span><strong>200 ETB</strong>
                  </div>
                  <button
                    type="button"
                    className="payment-button payment-button-muted"
                    onClick={() => copyAccountNumber(selectedMethod.accountNumber)}
                  >
                    <Copy size={15} /> Copy {selectedMethod.accountLabel.toLowerCase()}
                  </button>
                </div>
              )}

              <label htmlFor="payment-transaction-id">Transaction reference / transaction ID</label>
              <input
                id="payment-transaction-id"
                name="transactionId"
                value={transactionId}
                onChange={(event) => setTransactionId(event.target.value)}
                maxLength={120}
                autoComplete="off"
                required
              />
              <label htmlFor="payment-sender-phone">Sender phone number <span>(optional)</span></label>
              <input
                id="payment-sender-phone"
                name="senderPhone"
                type="tel"
                value={senderPhone}
                onChange={(event) => setSenderPhone(event.target.value)}
                autoComplete="tel"
                placeholder="09... or +251..."
              />
              <label htmlFor="payment-receipt">Payment receipt image <span>JPG, JPEG, PNG, or WebP · max 5 MB</span></label>
              <input
                id="payment-receipt"
                name="receipt"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setReceipt(event.target.files?.[0] || null)}
                required
              />
              {(!config?.paymentMethods || config.paymentMethods.length === 0) && <p className="payment-config-warning">Payment account details are currently unavailable.</p>}
              <button type="submit" className="payment-button payment-button-submit" disabled={submitting || !selectedMethod}>
                {submitting ? <><LoaderCircle size={16} className="payment-spin" /> Submitting...</> : "Submit payment request"}
              </button>
            </form>
          )}

          <div className="payment-history-heading"><h3>Payment history</h3><span>{payments.length} {payments.length === 1 ? "request" : "requests"}</span></div>
          {payments.length === 0 ? (
            <p className="payment-history-empty">No payment requests yet.</p>
          ) : (
            <div className="payment-history-list">
              {payments.map((payment) => (
                <article className="payment-history-row" key={payment.id}>
                  <div><strong>{payment.amount} {payment.currency}</strong><span>{formatDate(payment.createdAt)}</span></div>
                  <span className={`payment-status payment-status-${payment.status.toLowerCase()}`}>
                    {payment.status === "PENDING" ? <Clock3 size={14} /> : payment.status === "COMPLETED" ? <CircleCheck size={14} /> : <CircleX size={14} />}
                    {statusLabels[payment.status]}
                  </span>
                  <span className="payment-history-method">{payment.paymentMethod || "Legacy payment"}</span>
                  {payment.adminNote && <p>{payment.adminNote}</p>}
                  <button type="button" className="payment-receipt-link" onClick={() => showReceipt(payment)}>View receipt</button>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {receiptPreview && (
        <div className="payment-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeReceipt(); }}>
          <section className="payment-modal payment-receipt-modal" role="dialog" aria-modal="true" aria-labelledby="receipt-modal-title">
            <header><h3 id="receipt-modal-title">Payment receipt</h3><button type="button" onClick={closeReceipt} aria-label="Close receipt"><X size={19} /></button></header>
            <p>{receiptPreview.payment.transactionId}</p>
            <img src={receiptPreview.url} alt={`Receipt for transaction ${receiptPreview.payment.transactionId}`} />
          </section>
        </div>
      )}

      {decision && (
        <div className="payment-modal-backdrop">
          <form className="payment-modal" onSubmit={decidePayment} role="dialog" aria-modal="true" aria-labelledby="decision-modal-title">
            <header>
              <h3 id="decision-modal-title">{decision.action === "approve" ? "Confirm payment approval" : "Reject payment request"}</h3>
              <button type="button" onClick={() => setDecision(null)} aria-label="Close review dialog"><X size={19} /></button>
            </header>
            {decision.action === "approve" && (
              <label className="payment-verification-check">
                <input type="checkbox" checked={verifiedExternally} onChange={(event) => setVerifiedExternally(event.target.checked)} required />
                I verified this {decision.paymentMethod === "CBE" ? "CBE" : "Telebirr"} transaction against the official account records. The screenshot alone is not sufficient.
              </label>
            )}
            <label htmlFor="payment-admin-note">Admin note <span>(optional)</span></label>
            <textarea id="payment-admin-note" value={adminNote} onChange={(event) => setAdminNote(event.target.value)} maxLength={1000} rows={3} />
            <div className="payment-modal-actions">
              <button type="button" className="payment-button payment-button-muted" onClick={() => setDecision(null)}>Cancel</button>
              <button type="submit" className={`payment-button ${decision.action === "approve" ? "payment-button-approve" : "payment-button-reject"}`} disabled={busyPaymentId === decision.id || (decision.action === "approve" && !verifiedExternally)}>
                {busyPaymentId === decision.id ? "Saving..." : decision.action === "approve" ? "Confirm approval" : "Confirm rejection"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
