const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const CSV_FILE = path.join(__dirname, 'transactions.csv');

app.use(express.json());
app.use(express.static('public'));

// Initialize CSV with headers if it doesn't exist
if (!fs.existsSync(CSV_FILE)) {
    fs.writeFileSync(CSV_FILE, 'TransactionID,Timestamp,Employee,CustomerPhone,PaymentMethod,Barcode,OriginalPrice,Discount,FinalPrice\n');
}

app.post('/checkout', (req, res) => {
    try {
        const { employee, phone, paymentMethod, items } = req.body;
        
        if (!items || items.length === 0) {
            return res.status(400).json({ error: 'No items to checkout' });
        }

        const txId = Date.now();
        const timestamp = new Date(txId).toISOString();
        let csvContent = '';
        
        items.forEach(item => {
            // Remove commas to prevent CSV breakage
            const safeEmployee = (employee || '').replace(/,/g, '');
            const safePhone = (phone || '').replace(/,/g, '');
            const safePayment = (paymentMethod || '').replace(/,/g, '');
            const safeBarcode = (item.barcode || '').replace(/,/g, '');
            const originalPrice = parseFloat(item.originalPrice) || 0;
            const discount = parseFloat(item.discount) || 0;
            const finalPrice = parseFloat(item.finalPrice) || 0;
            
            // Format discount up to 2 decimals
            const formattedDiscount = discount.toFixed(2);
            
            csvContent += `${txId},${timestamp},${safeEmployee},${safePhone},${safePayment},${safeBarcode},${originalPrice},${formattedDiscount},${finalPrice}\n`;
        });
        
        fs.appendFileSync(CSV_FILE, csvContent);
        res.json({ success: true });
    } catch (error) {
        console.error('Checkout error:', error);
        res.status(500).json({ error: 'Failed to process checkout' });
    }
});

app.listen(PORT, () => {
    console.log(`\n==============================================`);
    console.log(`✅ POS System running at http://localhost:${PORT}`);
    console.log(`==============================================\n`);
});
