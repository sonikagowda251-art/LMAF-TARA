
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../Contexts/CartContext";
import { useAuth } from "../Contexts/AuthContext";
import { useOrders } from "../Contexts/OrdersContext";
import { formatINR } from "../utils/data";
import { ESTIMATED_DELIVERY_TEXT } from "../utils/delivery";

const PAYMENTS = [
  {
    id: "cod",
    label: "Cash on Delivery",
    note: "Pay when your order arrives",
  },
  {
    id: "card",
    label: "Credit / Debit Card",
    note: "Visa, Mastercard, RuPay",
  },
  {
    id: "upi",
    label: "UPI",
    note: "GPay, PhonePe, Paytm",
  },
  {
    id: "emi",
    label: "EMI",
    note: "No cost EMI available",
  },
];

const emptyAddress = {
  name: "",
  phone: "",
  pincode: "",
  line1: "",
  city: "",
  state: "",
  type: "Home",
};

export default function Checkout() {
  const {
    items,
    totalPrice,
    totalMrp,
    discount,
    delivery,
    total,
    count,
    clearCart,
  } = useCart();

  const { user } = useAuth();
  const { placeOrder } = useOrders();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);

  const [address, setAddress] = useState({
    ...emptyAddress,
    name: user?.name || "",
    phone: user?.phone || "",
  });

  const [payment, setPayment] = useState("cod");
  const [errors, setErrors] = useState({});
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState("");

  if (items.length === 0) {
    return (
      <div className="fk-empty fk-page">
        <h2>Nothing to check out</h2>
        <p>Your cart is empty.</p>

        <Link to="/search" className="fk-btn fk-btn-primary">
          Continue shopping
        </Link>
      </div>
    );
  }

  const set = (key, value) => {
    setAddress((previous) => ({
      ...previous,
      [key]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [key]: "",
    }));
  };

  const validateAddress = () => {
    const newErrors = {};

    if (!address.name.trim()) {
      newErrors.name = "Full name is required";
    }

    if (!/^\d{10}$/.test(address.phone.replace(/\D/g, ""))) {
      newErrors.phone = "Enter a valid 10-digit mobile number";
    }

    if (!/^\d{6}$/.test(address.pincode)) {
      newErrors.pincode = "Enter a valid 6-digit pincode";
    }

    if (!address.line1.trim()) {
      newErrors.line1 = "Address is required";
    }

    if (!address.city.trim()) {
      newErrors.city = "City is required";
    }

    if (!address.state.trim()) {
      newErrors.state = "State is required";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const field = (key, label, props = {}) => (
    <div className={errors[key] ? "fk-field err" : "fk-field"}>
      <label>{label}</label>

      <input
        value={address[key]}
        onChange={(event) => set(key, event.target.value)}
        {...props}
      />

      {errors[key] && (
        <span className="fk-err">{errors[key]}</span>
      )}
    </div>
  );

  // Place order in MongoDB.
  const placeMyOrder = async () => {
    if (!user) {
      setOrderError("Please log in before placing your order.");
      return;
    }

    if (!validateAddress()) {
      setStep(2);
      return;
    }

    try {
      setPlacingOrder(true);
      setOrderError("");

      const order = await placeOrder({
        address,
        payment,
      });

      // Clear cart only after successful order creation.
      await clearCart();

      navigate("/order-success", {
        state: {
          orderId: order.id,
        },
      });
    } catch (error) {
      console.error("Order placement error:", error);

      setOrderError(
        error.message || "Unable to place your order. Please try again."
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <div className="fk-checkout">
      <div className="fk-co-main">

        {/* Checkout steps */}
        <ol className="fk-steps">
          <li
            className={step >= 1 ? "on" : ""}
            onClick={() => step > 1 && setStep(1)}
          >
            1. Login
          </li>

          <li
            className={step >= 2 ? "on" : ""}
            onClick={() => step > 2 && setStep(2)}
          >
            2. Delivery Address
          </li>

          <li
            className={step >= 3 ? "on" : ""}
            onClick={() => step > 3 && setStep(3)}
          >
            3. Payment
          </li>
        </ol>

        {/* Step 1: Login */}
        {step === 1 && (
          <section className="fk-co-card">
            <h3>
              {user
                ? `Logged in as ${user.name}`
                : "Please log in to continue"}
            </h3>

            {user ? (
              <p className="fk-muted">
                {user.email || user.phone || "Customer account"}
              </p>
            ) : (
              <p className="fk-muted">
                <Link to="/login">Log in</Link> to place and track your order.
              </p>
            )}

            {user ? (
              <button
                type="button"
                className="fk-btn fk-btn-primary"
                onClick={() => setStep(2)}
              >
                Continue
              </button>
            ) : (
              <Link to="/login" className="fk-btn fk-btn-primary">
                Login to Continue
              </Link>
            )}
          </section>
        )}

        {/* Step 2: Delivery Address */}
        {step === 2 && (
          <section className="fk-co-card">
            <h3>Delivery Address</h3>

            <div className="fk-form-grid">
              {field("name", "Full Name", {
                placeholder: "e.g. Aarav Sharma",
              })}

              {field("phone", "Mobile Number", {
                placeholder: "10-digit number",
                type: "tel",
                maxLength: 10,
              })}

              {field("pincode", "Pincode", {
                placeholder: "6-digit pincode",
                maxLength: 6,
              })}

              <div className="fk-field full">
                <label>Address (House no, Street, Area)</label>

                <input
                  value={address.line1}
                  onChange={(event) => set("line1", event.target.value)}
                  placeholder="Flat / House, Street, Landmark"
                />

                {errors.line1 && (
                  <span className="fk-err">{errors.line1}</span>
                )}
              </div>

              {field("city", "City")}
              {field("state", "State")}
            </div>

            <div className="fk-type">
              <span>Address Type</span>

              {["Home", "Work", "Other"].map((type) => (
                <label key={type}>
                  <input
                    type="radio"
                    name="addressType"
                    checked={address.type === type}
                    onChange={() => set("type", type)}
                  />

                  {type}
                </label>
              ))}
            </div>

            <div className="fk-co-btns">
              <button
                type="button"
                className="fk-btn fk-btn-outline"
                onClick={() => setStep(1)}
              >
                Back
              </button>

              <button
                type="button"
                className="fk-btn fk-btn-primary"
                onClick={() => {
                  if (validateAddress()) {
                    setStep(3);
                  }
                }}
              >
                Continue to Payment
              </button>
            </div>
          </section>
        )}

        {/* Step 3: Payment */}
        {step === 3 && (
          <section className="fk-co-card">
            <h3>Payment Method</h3>

            <div className="fk-pay">
              {PAYMENTS.map((option) => (
                <label
                  key={option.id}
                  className={
                    payment === option.id
                      ? "fk-payopt on"
                      : "fk-payopt"
                  }
                >
                  <input
                    type="radio"
                    name="pay"
                    checked={payment === option.id}
                    onChange={() => setPayment(option.id)}
                  />

                  <div>
                    <p>{option.label}</p>
                    <small>{option.note}</small>
                  </div>
                </label>
              ))}
            </div>

            {/* Order review */}
            <div className="fk-review">
              <h4>
                Order Review · {count} item{count === 1 ? "" : "s"}
              </h4>

              <ul>
                {items.map((item) => (
                  <li key={`${item.product._id}-${item.size}`}>
                    <img
                      src={item.product.image}
                      alt={item.product.name}
                    />

                    <span className="fk-rev-name">
                      {item.product.name}
                    </span>

                    <span>Qty {item.qty}</span>

                    <b>
                      ₹{formatINR(item.product.price * item.qty)}
                    </b>
                  </li>
                ))}
              </ul>
            </div>

            {orderError && (
              <p className="fk-err">{orderError}</p>
            )}

            <div className="fk-co-btns">
              <button
                type="button"
                className="fk-btn fk-btn-outline"
                onClick={() => setStep(2)}
                disabled={placingOrder}
              >
                Back
              </button>

              <button
                type="button"
                className="fk-btn fk-btn-buy"
                onClick={placeMyOrder}
                disabled={placingOrder}
              >
                {placingOrder
                  ? "PLACING ORDER..."
                  : `Place Order · ₹${formatINR(total)}`}
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Price summary */}
      <aside className="fk-pricebox">
        <h3>PRICE DETAILS</h3>
        <p className="fk-muted">🚚 {ESTIMATED_DELIVERY_TEXT}</p>

        <div className="fk-price-row">
          <span>Price ({count} item{count === 1 ? "" : "s"})</span>
          <span>₹{formatINR(totalMrp)}</span>
        </div>

        <div className="fk-price-row discount">
          <span>Discount</span>
          <span>− ₹{formatINR(discount)}</span>
        </div>

        <div className="fk-price-row">
          <span>Delivery</span>

          <span>
            {delivery === 0 ? (
              <span className="fk-off">FREE</span>
            ) : (
              `₹${formatINR(delivery)}`
            )}
          </span>
        </div>

        <div className="fk-price-row total">
          <span>Total</span>
          <span>₹{formatINR(total)}</span>
        </div>

        <p className="fk-savings">
          You save ₹
          {formatINR(discount + (delivery === 0 ? 40 : 0))}
          {" "}on this order
        </p>
      </aside>
    </div>
  );
}
