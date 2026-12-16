
import { Link, useLocation } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { formatINR } from "../utils/data";
import { ESTIMATED_DELIVERY_TEXT } from "../utils/delivery";

export default function OrderSuccess() {
  const { state } = useLocation();

  // Order returned by the MongoDB backend during checkout
  const order = state?.order || null;

  const orderId =
    order?._id ||
    order?.id ||
    state?.orderId ||
    "";

  const itemCount = order?.orderItems?.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  ) ?? order?.items?.reduce(
    (sum, item) => sum + Number(item.qty || item.quantity || 0),
    0
  ) ?? 0;

  const amount =
    order?.totalPrice ??
    state?.amount ??
    order?.amount?.total ??
    0;

  const paymentMethod =
    order?.paymentMethod ||
    state?.payment ||
    "COD";

  const shippingAddress =
    order?.shippingAddress ||
    state?.address ||
    {};

  const customerName =
    shippingAddress.fullName ||
    shippingAddress.name ||
    "";

  const city = shippingAddress.city || "";

  return (
    <div className="fk-success fk-page">
      <div className="fk-success-card">
        <CheckCircle2
          size={54}
          className="fk-success-icon"
        />

        <h2>Order Confirmed! 🎉</h2>

        <p className="fk-muted">
          Thanks for shopping with LMAF TARA.
          Your order has been placed successfully.<br />{ESTIMATED_DELIVERY_TEXT}.
        </p>

        {orderId && (
          <div className="fk-success-detail">
            <p>
              <b>Order ID:</b> {orderId}
            </p>

            {itemCount > 0 && (
              <p>
                <b>Items:</b> {itemCount}
              </p>
            )}

            <p>
              <b>Order Total:</b> ₹{formatINR(amount)}
            </p>

            <p>
              <b>Payment:</b>{" "}
              {paymentMethod === "COD"
                ? "Cash on Delivery"
                : paymentMethod === "ONLINE"
                ? "Online Payment"
                : paymentMethod}
            </p>

            {customerName && (
              <p>
                <b>Deliver to:</b> {customerName}
                {city ? `, ${city}` : ""}
              </p>
            )}
          </div>
        )}

        {!orderId && (
          <p className="fk-muted">
            Your order reference is not available.
            Please check My Orders.
          </p>
        )}

        <div className="fk-success-btns">
          <Link
            to="/orders"
            className="fk-btn fk-btn-primary"
          >
            Track Your Order
          </Link>

          <Link
            to="/search"
            className="fk-btn fk-btn-outline"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
