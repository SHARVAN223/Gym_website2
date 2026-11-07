import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import api from "../services/api";

const Payment = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const planId = searchParams.get("plan");

    const [plan, setPlan] = useState(null);
    const [loading, setLoading] = useState(true);
    const [paying, setPaying] = useState(false);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        const fetchPlan = async () => {
            try {
                const response = await api.get("membership/");

                const selectedPlan = response.data.find(
                    (item) => item.id === Number(planId)
                );

                setPlan(selectedPlan);
            } catch (error) {
                console.error("Payment Plan Error:", error);
            } finally {
                setLoading(false);
            }
        };

        if (planId) {
            fetchPlan();
        } else {
            setLoading(false);
        }
    }, [planId]);

    if (loading) {
        return (
            <section className="bg-black text-white min-vh-100 d-flex align-items-center justify-content-center">
                <div className="spinner-border text-danger"></div>
            </section>
        );
    }

    if (!plan) {
        return (
            <section className="bg-black text-white min-vh-100 d-flex align-items-center justify-content-center">
                <div className="text-center">
                    <h3>Plan Not Found</h3>

                    <button
                        className="btn btn-danger mt-3"
                        onClick={() => navigate("/membership")}
                    >
                        BACK TO MEMBERSHIP
                    </button>
                </div>
            </section>
        );
    }

        const handlePayment = async () => {
        setMessage(null);

       
        if (!localStorage.getItem("access")) {
            localStorage.setItem("pendingPlanId", plan.id);
            navigate(`/login?plan=${plan.id}`);
            return;
        }

       
        if (!window.Razorpay) {
            setMessage({
                type: "danger",
                text: "Payment system could not be loaded. Please check your internet and refresh the page.",
            });
            return;
        }

        setPaying(true);

        
        let order;
        try {
            const res = await api.post("membership/create-order/", {
                plan: plan.id,
            });
            order = res.data;
        } catch (error) {
            if (error.response?.status === 401) {
                localStorage.setItem("pendingPlanId", plan.id);
                navigate(`/login?plan=${plan.id}`);
                return;
            }
            setMessage({
                type: "danger",
                text:
                    error.response?.data?.error ||
                    "Could not start the payment. Please try again.",
            });
            setPaying(false);
            return;
        }

        
        let completed = false;

        const options = {
            key: order.key_id,
            amount: order.amount,
            currency: order.currency,
            name: "PowerFit Gym",
            description: `${order.plan_name} Membership`,
            order_id: order.order_id,

                        handler: async (response) => {
                completed = true;

               
                try {
                    const res = await api.post("membership/verify-payment/", {
                        razorpay_order_id: response.razorpay_order_id,
                        razorpay_payment_id: response.razorpay_payment_id,
                        razorpay_signature: response.razorpay_signature,
                    });

                    const receipt = res.data.receipt;

                    if (receipt) {
                       
                        sessionStorage.setItem(
                            "paymentReceipt",
                            JSON.stringify(receipt)
                        );
                        navigate("/payment-success", { state: { receipt } });
                    } else {
                        setMessage({
                            type: "success",
                            text: "Payment verified! Your membership is now active.",
                        });
                        setPaying(false);
                    }
                } catch (error) {
                    setMessage({
                        type: "danger",
                        text: `${
                            error.response?.data?.error ||
                            "We could not verify your payment."
                        } If money was deducted, do not pay again. Please contact us with this payment ID: ${response.razorpay_payment_id}`,
                    });
                    setPaying(false);
                }
            },
            modal: {
                ondismiss: () => {
                    if (!completed) {
                        setMessage({
                            type: "warning",
                            text: "Payment was not completed. You can try again.",
                        });
                        setPaying(false);
                    }
                },
            },

            theme: { color: "#dc3545" },
        };

        const rzp = new window.Razorpay(options);

        rzp.on("payment.failed", (resp) => {
            setMessage({
                type: "danger",
                text: `Payment failed: ${
                    resp.error?.description || "Please try again."
                }`,
            });
        });

        rzp.open();
    };

    return (
        <section className="bg-black text-white min-vh-100 py-5">
            <div className="container py-5">

                <div className="text-center mb-5">
                    <p className="text-danger fw-bold text-uppercase mb-2">
                        Secure Payment
                    </p>

                    <h1 className="fw-bold">
                        COMPLETE YOUR{" "}
                        <span className="text-danger">PAYMENT</span>
                    </h1>

                    <p className="text-secondary">
                        Choose your membership plan and complete the payment.
                    </p>
                </div>

                <div className="row justify-content-center">
                    <div className="col-md-7 col-lg-5">

                        <div
                            className="p-4 p-md-5 rounded-4 border border-danger"
                            style={{
                                background:
                                    "linear-gradient(145deg, #181818, #090909)",
                            }}
                        >

                            <div className="text-center mb-4">

                                <div
                                    className="mx-auto mb-3 rounded-circle d-flex align-items-center justify-content-center"
                                    style={{
                                        width: "70px",
                                        height: "70px",
                                        backgroundColor:
                                            "rgba(220,53,69,0.12)",
                                    }}
                                >
                                    <i className="bi bi-credit-card-fill text-danger fs-2"></i>
                                </div>

                                <h3 className="fw-bold">
                                    {plan.name}
                                </h3>

                                <p className="text-secondary mb-0">
                                    {plan.duration}
                                </p>
                            </div>

                            <hr className="border-secondary" />

                            <div className="text-center my-4">

                                <p className="text-secondary mb-1">
                                    Total Amount
                                </p>

                                <h2 className="display-5 fw-bold">
                                    ₹{Number(plan.price).toLocaleString("en-IN")}
                                </h2>

                            </div>

                            <div className="mb-4">

                                <p>
                                    <i className="bi bi-shield-check text-danger me-2"></i>
                                    Secure Payment
                                </p>

                                <p>
                                    <i className="bi bi-check-circle-fill text-danger me-2"></i>
                                    Instant Membership Activation
                                </p>

                                <p>
                                    <i className="bi bi-person-check-fill text-danger me-2"></i>
                                    Access to Gym Facilities
                                </p>

                            </div>

                            {message && (
                                <div className={`alert alert-${message.type} text-center`}>
                                    {message.text}
                                </div>
                            )}

                            <button
                                className="btn btn-danger w-100 rounded-pill py-3 fw-bold"
                                onClick={handlePayment}
                                disabled={paying || message?.type === "success"}
                            >
                                {paying ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2"></span>
                                        Processing...
                                    </>
                                ) : (
                                    <>
                                        PAY ₹{Number(plan.price).toLocaleString("en-IN")}
                                        <i className="bi bi-lock-fill ms-2"></i>
                                    </>
                                )}
                            </button>

                            <button
                                className="btn btn-outline-secondary w-100 rounded-pill py-2 mt-3"
                                onClick={() =>
                                    navigate(`/checkout?plan=${plan.id}`)
                                }
                                disabled={paying}
                            >
                                BACK TO CHECKOUT
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Payment; 