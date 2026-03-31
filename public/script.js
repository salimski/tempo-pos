let items = [];

const addItemForm = document.getElementById('addItemForm');
const barcodeInput = document.getElementById('barcode');
const priceInput = document.getElementById('price');
const itemsList = document.getElementById('itemsList');
const emptyState = document.getElementById('emptyState');
const totalAmountDisplay = document.getElementById('totalAmount');
const checkoutBtn = document.getElementById('checkoutBtn');
const notification = document.getElementById('notification');

addItemForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const barcode = barcodeInput.value.trim();
    const originalPriceInput = parseFloat(priceInput.value);
    const discountValue = parseFloat(document.getElementById('discount').value) || 0;
    const discountType = document.getElementById('discountType').value;
    const itemType = document.getElementById('itemType').value;
    
    if (barcode && !isNaN(originalPriceInput)) {
        let discountFlat = 0;
        let discountPercent = 0;

        if (discountType === 'percent') {
            discountPercent = discountValue;
            discountFlat = originalPriceInput * (discountValue / 100);
        } else {
            discountFlat = discountValue;
            discountPercent = originalPriceInput > 0 ? (discountValue / originalPriceInput) * 100 : 0;
        }

        let finalPrice = originalPriceInput - discountFlat;
        if (finalPrice < 0) {
            alert("Discount cannot exceed the original price.");
            return;
        }
        
        let originalPrice = originalPriceInput;
        if (itemType === 'return') {
            originalPrice = -originalPriceInput;
            finalPrice = -finalPrice;
        }
        
        // Ensure discount percentage doesn't exceed 100% just in case
        const safeDiscountPercent = Math.min(discountPercent, 100);
        
        addItem(barcode, originalPrice, safeDiscountPercent, finalPrice, itemType);
        
        barcodeInput.value = '';
        priceInput.value = '';
        document.getElementById('discount').value = '0';
        if (document.getElementById('itemType')) document.getElementById('itemType').value = 'sale';
        barcodeInput.focus();
    }
});

function addItem(barcode, originalPrice, discount, finalPrice, type) {
    const item = { id: Date.now().toString(), barcode, originalPrice, discount, finalPrice, type };
    items.push(item);
    renderItems();
}

function removeItem(id) {
    items = items.filter(item => item.id !== id);
    renderItems();
}

function renderItems() {
    // Clear list except empty state
    itemsList.innerHTML = '';
    
    if (items.length === 0) {
        itemsList.appendChild(emptyState);
        emptyState.style.display = 'block';
        checkoutBtn.disabled = true;
    } else {
        emptyState.style.display = 'none';
        checkoutBtn.disabled = false;
        
        items.forEach(item => {
            const row = document.createElement('div');
            row.className = 'item-row';
            
            let priceDisplay = `₪${item.finalPrice.toFixed(2)}`;
            if (item.discount > 0) {
                priceDisplay = `<span style="text-decoration: line-through; color: #9CA3AF; margin-right: 0.5rem; font-size: 0.9em;">₪${item.originalPrice.toFixed(2)}</span>${priceDisplay}`;
            }

            const isReturn = item.type === 'return';
            const badge = isReturn ? `<span style="background: var(--danger); color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.7em; margin-right: 0.5rem; font-weight: bold; vertical-align: middle;">RETURN</span>` : '';

            row.innerHTML = `
                <div class="item-details">
                    <span class="item-barcode">${badge}${item.barcode}</span>
                    <span class="item-price" ${isReturn ? 'style="color: var(--danger);"' : ''}>${priceDisplay}</span>
                </div>
                <button type="button" class="btn btn-danger" onclick="removeItem('${item.id}')" title="Remove Item">
                    <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                </button>
            `;
            itemsList.appendChild(row);
        });
    }
    
    updateTotal();
}

function updateTotal() {
    const total = items.reduce((sum, item) => sum + item.finalPrice, 0);
    totalAmountDisplay.textContent = total.toFixed(2);
}

// Checkout Logic
checkoutBtn.addEventListener('click', async () => {
    const employee = document.getElementById('employee').value.trim();
    const paymentMethod = document.getElementById('paymentMethod').value;
    const phone = document.getElementById('phone').value.trim();

    if (!employee) {
        alert("Please enter the Employee Number.");
        document.getElementById('employee').focus();
        return;
    }

    if (items.length === 0) {
        alert("Please add at least one item before checking out.");
        return;
    }

    // Disable button to prevent double-click
    checkoutBtn.disabled = true;
    checkoutBtn.textContent = 'Processing...';

    try {
        const payload = {
            employee,
            phone,
            paymentMethod,
            items: items.map(i => ({ 
                barcode: i.barcode, 
                originalPrice: i.originalPrice, 
                discount: i.discount, 
                finalPrice: i.finalPrice 
            }))
        };

        const response = await fetch('/checkout', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            showNotification();
            resetForm();
        } else {
            console.error("Server error during checkout");
            alert("Failed to process checkout. Please try again.");
            checkoutBtn.disabled = false;
            checkoutBtn.textContent = 'Complete Checkout';
        }
    } catch (error) {
        console.error("Network error:", error);
        alert("Network error. Please make sure the server is running.");
        checkoutBtn.disabled = false;
        checkoutBtn.textContent = 'Complete Checkout';
    }
});

function resetForm() {
    items = [];
    renderItems();
    // Keep employee and payment method, but clear phone and barcode just in case
    document.getElementById('phone').value = '';
    barcodeInput.value = '';
    priceInput.value = '';
    if (document.getElementById('discount')) document.getElementById('discount').value = '0';
    if (document.getElementById('itemType')) document.getElementById('itemType').value = 'sale';
    checkoutBtn.textContent = 'Complete Checkout';
    barcodeInput.focus();
}

function showNotification() {
    notification.classList.remove('hidden');
    setTimeout(() => {
        notification.classList.add('hidden');
    }, 3000);
}
