
import { useEffect, useState } from "react";
import {
  ShieldCheck,
  CheckCircle,
  XCircle,
  Clock,
  RefreshCw,
} from "lucide-react";

const API_URL = "http://127.0.0.1:8000";

export default function Approvals() {
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  async function fetchApprovals() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/approvals`);

      if (!response.ok) {
        throw new Error("Unable to load approvals");
      }

      const data = await response.json();
      setApprovals(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchApprovals();
  }, []);

  async function handleDecision(id, decision) {
    setBusy(id);
    setError("");
    setFeedback("");

    try {
      const response = await fetch(
        `${API_URL}/approvals/${id}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ decision }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Approval request failed"
        );
      }

      setFeedback(data.answer);
    } catch (err) {
      setError(err.message);
    } finally {
      await fetchApprovals();
      setBusy(null);
    }
  }

  const pending = approvals.filter(
    (a) => a.status === "pending"
  ).length;

  const approved = approvals.filter(
    (a) => a.status === "approved"
  ).length;

  const rejected = approvals.filter(
    (a) => a.status === "rejected"
  ).length;

  const stats = [
    {
      title: "Pending",
      value: pending,
      icon: Clock,
      color: "text-amber-400",
    },
    {
      title: "Approved",
      value: approved,
      icon: CheckCircle,
      color: "text-green-400",
    },
    {
      title: "Rejected",
      value: rejected,
      icon: XCircle,
      color: "text-red-400",
    },
  ];

  return (
    <div className="p-6 md:p-8 w-full text-white">

      <div className="flex justify-between items-center mb-8">

        <div>
          <h1 className="text-3xl font-bold">
            Human Approvals
          </h1>

          <p className="text-slate-400 mt-2">
            Review and control sensitive AI actions.
          </p>
        </div>

        <button
          onClick={fetchApprovals}
          disabled={loading || busy !== null}
          className="flex items-center gap-2 bg-slate-800 px-4 py-3 rounded-xl hover:bg-slate-700 disabled:opacity-50"
        >
          <RefreshCw size={18} />
          Refresh
        </button>

      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">

        {stats.map(({ title, value, icon: Icon, color }) => (
          <div
            key={title}
            className="bg-[#151e30] border border-slate-800 rounded-2xl p-6"
          >
            <div className="flex justify-between">
              <p className="text-slate-400">{title}</p>
              <Icon className={color} size={24} />
            </div>

            <h2 className="text-4xl font-bold mt-4">
              {value}
            </h2>
          </div>
        ))}

      </div>

      {error && (
        <div className="bg-red-500/10 text-red-400 p-4 rounded-xl mb-5">
          {error}
        </div>
      )}

      {feedback && (
        <div className="bg-indigo-500/10 text-indigo-300 p-4 rounded-xl mb-5">
          {feedback}
        </div>
      )}

      {loading && <p>Loading approvals...</p>}

      {!loading && !error && approvals.length === 0 && (
        <div className="bg-[#151e30] rounded-2xl p-12 text-center border border-slate-800">

          <ShieldCheck
            size={48}
            className="mx-auto text-indigo-400 mb-4"
          />

          <h2 className="text-xl font-semibold">
            No approval requests
          </h2>

          <p className="text-slate-400 mt-2">
            Sensitive AI actions will appear here.
          </p>

        </div>
      )}

      <div className="space-y-5">

        {approvals.map((approval) => (
          <div
            key={approval.approval_id}
            className="bg-[#151e30] border border-slate-800 rounded-2xl p-6"
          >

            <div className="flex justify-between mb-5">
              <h2 className="text-xl font-semibold">
                Action Review
              </h2>

              <span className="capitalize bg-slate-800 px-3 py-1 rounded-full">
                {approval.status}
              </span>
            </div>

            {approval.actions.map((action, index) => (
              <div
                key={index}
                className="bg-[#0b1120] rounded-xl p-4 mb-4"
              >
                <p className="text-indigo-400 font-semibold">
                  {action.name}
                </p>

                <pre className="text-slate-300 mt-3 whitespace-pre-wrap break-words">
                  {JSON.stringify(action.args, null, 2)}
                </pre>
              </div>
            ))}

            {approval.status === "pending" && (
              <div className="flex gap-3">

                <button
                  disabled={busy !== null}
                  onClick={() =>
                    handleDecision(
                      approval.approval_id,
                      "approve"
                    )
                  }
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 px-5 py-3 rounded-xl disabled:opacity-50"
                >
                  <CheckCircle size={18} />
                  Approve
                </button>

                <button
                  disabled={busy !== null}
                  onClick={() =>
                    handleDecision(
                      approval.approval_id,
                      "reject"
                    )
                  }
                  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 px-5 py-3 rounded-xl disabled:opacity-50"
                >
                  <XCircle size={18} />
                  Reject
                </button>

              </div>
            )}

          </div>
        ))}

      </div>

    </div>
  );
}
