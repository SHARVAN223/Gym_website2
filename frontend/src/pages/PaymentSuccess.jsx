import { useLocation, useNavigate } from "react-router-dom";
import { jsPDF } from "jspdf";

const GYM = {
    name: "Aarav Gym",
    address: "Bhopal MP",
    phone: "+91 7050093475",
    email: "aarav@gmail.com",
};

const formatDate = (value) => {
    if (!value) return "-";
    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatDateTime = (unixSeconds) => {
    if (!unixSeconds) return null;
    return new Date(unixSeconds * 1000).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const Row = ({ label, value }) => (
    <div className="d-flex justify-content-between align-items-start py-2 border-bottom border-secondary">
        <span className="text-secondary me-3">{label}</span>
        <span className="fw-semibold text-end" style={{ wordBreak: "break-all" }}>
            {value}
        </span>
    </div>
);

const PaymentSuccess = () => {
    const location = useLocation();
    const navigate = useNavigate();

    // पहले navigate से आया डेटा, वरना sessionStorage से (रीफ़्रेश करने पर)
    let receipt = location.state?.receipt || null;

    if (!receipt) {
        try {
            const saved = sessionStorage.getItem("paymentReceipt");
            receipt = saved ? JSON.parse(saved) : null;
        } catch (error) {
            receipt = null;
        }
    }

    if (!receipt) {
        return (
            <section className="bg-black text-white min-vh-100 d-flex align-items-center justify-content-center">
                <div className="text-center">
                    <h3>No receipt found</h3>
                    <p className="text-secondary">
                        Your receipt is not available on this page.
                    </p>
                    <button
                        className="btn btn-danger mt-3 rounded-pill px-4"
                        onClick={() => navigate("/")}
                    >
                        GO TO HOME
                    </button>
                </div>
            </section>
        );
    }

    const paidAt = formatDateTime(receipt.paid_at);
    const method = receipt.method
        ? receipt.method.charAt(0).toUpperCase() + receipt.method.slice(1)
        : null;

    const downloadReceipt = () => {
        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.getWidth();

        // Header: जिम की डिटेल
        const addressLines = doc.splitTextToSize(GYM.address, pageWidth - 28);
        const headerHeight = 24 + addressLines.length * 5 + 6;

        doc.setFillColor(220, 53, 69);
        doc.rect(0, 0, pageWidth, headerHeight, "F");

        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(20);
        doc.text(GYM.name, 14, 15);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text(addressLines, 14, 22);
        doc.text(
            `Phone: ${GYM.phone}  |  Email: ${GYM.email}`,
            14,
            22 + addressLines.length * 5 + 1
        );

        let y = headerHeight + 14;

        // Title
        doc.setTextColor(0, 0, 0);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(16);
        doc.text("PAYMENT RECEIPT", 14, y);

        doc.setTextColor(25, 135, 84);
        doc.setFontSize(12);
        doc.text("PAID", pageWidth - 14, y, { align: "right" });
        y += 12;

        const addSection = (title, rows) => {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.setTextColor(220, 53, 69);
            doc.text(title, 14, y);
            y += 3;

            doc.setDrawColor(200, 200, 200);
            doc.line(14, y, pageWidth - 14, y);
            y += 7;

            doc.setFontSize(10);
            rows.forEach(([label, value]) => {
                doc.setFont("helvetica", "normal");
                doc.setTextColor(100, 100, 100);
                doc.text(label, 14, y);

                doc.setFont("helvetica", "bold");
                doc.setTextColor(0, 0, 0);
                const lines = doc.splitTextToSize(String(value), 110);
                doc.text(lines, 70, y);
                y += 6 * lines.length + 1;
            });

            y += 6;
        };


        const cleanDateTime = paidAt
            ? paidAt.replace(/[\u202f\u00a0]/g, " ")
            : null;

        const paymentRows = [
            ["Amount Paid", `Rs. ${Number(receipt.amount).toLocaleString("en-IN")}`],
            ["Transaction ID", receipt.payment_id],
            ["Order ID", receipt.order_id],
        ];
        if (receipt.utr) paymentRows.push(["UTR / Ref No.", receipt.utr]);
        if (method) paymentRows.push(["Payment Method", method]);
        if (cleanDateTime) paymentRows.push(["Date & Time", cleanDateTime]);

        addSection("PAYMENT DETAILS", paymentRows);

        addSection("MEMBERSHIP DETAILS", [
            ["Name", receipt.customer_name],
            ["Email", receipt.customer_email],
            ["Plan", `${receipt.plan_name} (${receipt.duration})`],
            ["Valid From", formatDate(receipt.start_date)],
            ["Valid Until", formatDate(receipt.end_date)],
        ]);

        // Footer
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(120, 120, 120);
        doc.text(
            "This is a computer-generated receipt and does not need a signature.",
            14,
            y + 4
        );
        doc.text(`Thank you for choosing ${GYM.name}.`, 14, y + 10);

        doc.save(`PowerFit-Receipt-${receipt.payment_id}.pdf`);
    };

    return (
        <section className="bg-black text-white min-vh-100 py-5">
            <div className="container py-5">
                <div className="row justify-content-center">
                    <div className="col-md-8 col-lg-6">

                        <div className="text-center mb-4">
                            <div
                                className="mx-auto mb-3 rounded-circle d-flex align-items-center justify-content-center"
                                style={{
                                    width: "80px",
                                    height: "80px",
                                    backgroundColor: "rgba(25,135,84,0.15)",
                                }}
                            >
                                <i className="bi bi-check-circle-fill text-success fs-1"></i>
                            </div>

                            <h2 className="fw-bold">
                                Payment <span className="text-success">Successful</span>
                            </h2>

                            <p className="text-secondary mb-0">
                                Your membership is now active.
                            </p>
                        </div>

                        <div
                            className="p-4 rounded-4 border border-danger"
                            style={{
                                background: "linear-gradient(145deg, #181818, #090909)",
                            }}
                        >
                            <h5 className="fw-bold text-danger mb-3">
                                PAYMENT RECEIPT
                            </h5>

                            <Row
                                label="Amount Paid"
                                value={`₹${Number(receipt.amount).toLocaleString("en-IN")}`}
                            />
                            <Row label="Transaction ID" value={receipt.payment_id} />
                            <Row label="Order ID" value={receipt.order_id} />
                            {receipt.utr && <Row label="UTR / Ref No." value={receipt.utr} />}
                            {method && <Row label="Payment Method" value={method} />}
                            {paidAt && <Row label="Date & Time" value={paidAt} />}

                            <h5 className="fw-bold text-danger mt-4 mb-3">
                                MEMBERSHIP DETAILS
                            </h5>

                            <Row label="Name" value={receipt.customer_name} />
                            <Row label="Email" value={receipt.customer_email} />
                            <Row
                                label="Plan"
                                value={`${receipt.plan_name} (${receipt.duration})`}
                            />
                            <Row label="Valid From" value={formatDate(receipt.start_date)} />
                            <Row label="Valid Until" value={formatDate(receipt.end_date)} />
                        </div>

                        <div className="d-print-none">
                            <button
                                className="btn btn-danger w-100 rounded-pill py-3 fw-bold mt-4"
                                onClick={downloadReceipt}
                            >
                                DOWNLOAD RECEIPT
                                <i className="bi bi-download ms-2"></i>
                            </button>

                            <button
                                className="btn btn-outline-secondary w-100 rounded-pill py-2 mt-3"
                                onClick={() => navigate("/")}
                            >
                                BACK TO HOME
                            </button>
                        </div>

                    </div>
                </div>
            </div>
        </section>
    );
};

export default PaymentSuccess;