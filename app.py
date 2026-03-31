import streamlit as st
from supabase import create_client, Client
import os
from datetime import datetime, timezone
import time

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

url = os.environ.get("SUPABASE_URL")
key = os.environ.get("SUPABASE_KEY")

st.set_page_config(page_title="Streamlit POS", layout="wide", initial_sidebar_state="collapsed")

st.title("Streamlit POS System")

# Initialize Session State for the checkout cart
if "cart" not in st.session_state:
    st.session_state.cart = []

@st.cache_resource
def init_supabase():
    if not url or url == "YOUR_SUPABASE_URL_HERE" or not key or key == "YOUR_SUPABASE_ANON_KEY_HERE":
        return None
    try:
        return create_client(url, key)
    except Exception as e:
        st.error(f"Failed to initialize Supabase: {e}")
        return None

supabase: Client = init_supabase()

if not supabase:
    st.warning("⚠️ **Supabase credentials not found.** Please open the `.env` file in your `tempo` folder and paste your `SUPABASE_URL` and `SUPABASE_KEY`.")
    st.stop()

# Layout
col1, col2 = st.columns([2, 1.2], gap="large")

with col1:
    st.header("🛒 Add Items")
    
    with st.form("add_item_form", clear_on_submit=True):
        item_type = st.selectbox("Type", ["Sale (+)", "Return (-)"])
        barcode = st.text_input("Barcode", key="barcode_input")
        original_price_input = st.number_input("Original Price (₪)", min_value=0.0, step=0.01)
        
        c1, c2 = st.columns([2, 1])
        with c1:
            discount_val = st.number_input("Discount Value", min_value=0.0, step=0.01)
        with c2:
            discount_type = st.selectbox("Discount Type", ["₪", "%"])
            
        submitted = st.form_submit_button("Add Item", type="primary", use_container_width=True)
        
        if submitted:
            if not barcode:
                st.error("Please enter a barcode.")
            else:
                discount_flat = 0.0
                discount_percent = 0.0
                
                if discount_type == "%":
                    discount_percent = discount_val
                    discount_flat = original_price_input * (discount_val / 100)
                else:
                    discount_flat = discount_val
                    if original_price_input > 0:
                        discount_percent = (discount_val / original_price_input) * 100
                    else:
                        discount_percent = 0.0
                    
                final_price = original_price_input - discount_flat
                
                if final_price < 0:
                    st.error("Discount cannot exceed the original price!")
                else:
                    original_price = original_price_input
                    safe_discount_percent = min(discount_percent, 100.0)
                    
                    if item_type == "Return (-)":
                        original_price = -original_price
                        final_price = -final_price
                        
                    st.session_state.cart.append({
                        "id": str(int(time.time() * 1000)),
                        "barcode": barcode,
                        "original_price": original_price,
                        "discount_percent": safe_discount_percent,
                        "final_price": final_price,
                        "type": "return" if item_type == "Return (-)" else "sale"
                    })
                    st.success(f"Added: {barcode} for ₪{final_price:.2f}")

with col2:
    st.header("💳 Checkout")
    
    with st.container(border=True):
        employee = st.text_input("Employee Number")
        payment_method = st.selectbox("Payment Method", ["Cash", "Bit"])
        customer_phone = st.text_input("Customer Phone Number (Optional)")
        
    st.subheader("Current Cart")
    
    if len(st.session_state.cart) == 0:
        st.info("Cart is currently empty. Add items on the left.")
    else:
        for i, item in enumerate(st.session_state.cart):
            badge = "🔴" if item['type'] == 'return' else "🟢"
            with st.container(border=True):
                st.markdown(f"**{badge} {item['barcode']}**")
                
                price_str = f"₪{item['final_price']:.2f}"
                if item['discount_percent'] > 0:
                    price_str = f"~~₪{item['original_price']:.2f}~~ " + price_str
                    
                # Use columns for alignment and a mini delete button
                cc1, cc2 = st.columns([4, 1])
                with cc1:
                    st.write(price_str)
        
        total = sum(item['final_price'] for item in st.session_state.cart)
        st.markdown(f"### Total: **₪{total:.2f}**")
        
        if st.button("✅ Complete Checkout", type="primary", use_container_width=True):
            if not employee:
                st.error("Please enter Employee Number.")
            else:
                tx_id = str(int(time.time() * 1000))
                timestamp = datetime.now(timezone.utc).isoformat()
                
                records = []
                for item in st.session_state.cart:
                    records.append({
                        "transaction_id": tx_id,
                        "timestamp": timestamp,
                        "employee": employee,
                        "customer_phone": customer_phone,
                        "payment_method": payment_method,
                        "barcode": item['barcode'],
                        "original_price": round(item['original_price'], 2),
                        "discount": round(item['discount_percent'], 2),
                        "final_price": round(item['final_price'], 2),
                        "type": item['type']
                    })
                
                try:
                    data = supabase.table("transactions").insert(records).execute()
                    st.success(f"Transaction saved to Supabase! (ID: {tx_id})")
                    st.session_state.cart = []
                except Exception as e:
                    st.error(f"Failed to save to Supabase. Check your Table structure or Credentials. Error: {e}")

    if len(st.session_state.cart) > 0:
        if st.button("🗑️ Clear Cart", use_container_width=True):
            st.session_state.cart = []
            st.rerun()
