import React, { useState, useCallback } from 'react';
import { Upload, Loader2, AlertCircle, Image as ImageIcon, FileText, CheckCircle } from 'lucide-react';
import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';

// 🔧 WORKER CONFIGURATION
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export default function FileUploader({ onTransactions }) {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState(null);
  const [successCount, setSuccessCount] = useState(0);

  // ─────────────────────────────────────────────────────────────
  // 🧠 INTELLIGENT PARSER ENGINE (FIXED & UPGRADED)
  // ─────────────────────────────────────────────────────────────
  const parseRawText = (text) => {
    // 1. CLEANUP: Normalize spaces
    const cleanText = text.replace(/\r/g, '').replace(/\t/g, ' ');
    const lines = cleanText.split('\n').filter(line => line.trim().length > 0);
    const transactions = [];

    // 🛡️ SPECIAL HANDLER: UPI / PHONEPE / GPAY SCREENSHOTS
    // If we see "Paid to" or "Payment of", we treat it as a single receipt.
    if (/Paid to|Payment of|Transaction Successful/i.test(cleanText)) {
        // Regex to find "₹ 1,234.56" anywhere in the text
        const upiAmountMatch = cleanText.match(/[₹Rs]\s*([\d,]+(\.\d{1,2})?)/i);
        
        if (upiAmountMatch) {
            const rawAmt = parseFloat(upiAmountMatch[1].replace(/,/g, ''));
            // Extract Name (Lines usually look like: "Paid to \n Name \n ₹...")
            const nameMatch = cleanText.match(/Paid to\s+([A-Za-z ]+)/i);
            
            return [{
                id: Date.now(),
                date: new Date().toISOString().split('T')[0], // Screenshots are usually "Today"
                description: nameMatch ? `UPI to ${nameMatch[1].trim()}` : "UPI Transaction",
                amount: rawAmt,
                type: 'debit',
                category: 'UPI & Transfers'
            }];
        }
    }

    // 2. STANDARD PARSING (PDFs / Bank Statements)
    
    // REGEX: Only match numbers that clearly look like money (Currency symbol OR 0.00 format)
    // This ignores generic numbers like "119206087"
    const strictAmountRegex = /(?:₹|Rs\.?|INR|Amt)?\s*([\d,]+\.\d{2})\b/i;
    
    const stdDateRegex = /(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})|(\d{1,2}\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s\d{2,4})?)/i;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      const amountMatch = line.match(strictAmountRegex);

      if (amountMatch) {
        // Clean the number (remove commas)
        const rawAmountStr = amountMatch[1].replace(/,/g, '');
        const amount = parseFloat(rawAmountStr);
        
        // 🛡️ CRITICAL FIX: THE 11 CRORE BUG STOPPER 🛡️
        // If amount is > 1 Crore and line doesn't say "Investment", skip it.
        // This stops Transaction IDs being read as money.
        if (amount > 10000000 && !line.toLowerCase().includes('invest')) {
            continue; 
        }

        // Context Detection (Credit vs Debit)
        const context = (line + " " + (lines[i-1] || "")).toLowerCase();
        let type = 'debit';
        if (context.includes('cr') || context.includes('credit') || context.includes('received') || context.includes('deposit')) {
          type = 'credit';
        }

        // Date Detection (Current line -> Next line -> Prev line)
        let dateMatch = line.match(stdDateRegex);
        if (!dateMatch && lines[i+1]) dateMatch = lines[i+1].match(stdDateRegex);
        if (!dateMatch && lines[i-1]) dateMatch = lines[i-1].match(stdDateRegex);

        // Date Parser
        let finalDate = new Date().toISOString().split('T')[0];
        if (dateMatch) {
            const d = new Date(dateMatch[0]);
            if (!isNaN(d)) finalDate = d.toISOString().split('T')[0];
        }

        // Description Cleanup
        let desc = line
          .replace(amountMatch[0], '') // Remove amount
          .replace(dateMatch ? dateMatch[0] : '', '') // Remove date
          .replace(/[\d,]+\.\d{2}/, '') // Remove any stray numbers
          .replace(/[^a-zA-Z0-9\s]/g, '') // Remove special chars
          .trim();

        if (desc.length < 3) desc = "Unknown Transaction";

        if (amount > 0) {
          transactions.push({
            id: Date.now() + Math.random(),
            date: finalDate,
            description: desc,
            amount: amount,
            type: type,
            category: 'General'
          });
        }
      }
    }

    if (transactions.length === 0) throw new Error("No readable transactions found. Try a clearer image.");
    return transactions;
  };

  // ─────────────────────────────────────────────────────────────
  // 📊 STRUCTURED PARSER (Excel & CSV)
  // ─────────────────────────────────────────────────────────────
  // ─────────────────────────────────────────────────────────────
  // 📊 STRUCTURED PARSER (Excel & CSV) - UPDATED FOR YOUR CSV
  // ─────────────────────────────────────────────────────────────
  const normalizeStructuredData = (data) => {
    return data.map(row => {
      const normalizedRow = {};
      // Lowercase all keys to make them case-insensitive
      Object.keys(row).forEach(key => { normalizedRow[key.toLowerCase().trim()] = row[key]; });

      const date = normalizedRow['date'] || normalizedRow['txn date'] || new Date().toISOString();
      const description = normalizedRow['description'] || normalizedRow['narration'] || normalizedRow['name'] || "Unknown"; // Added 'name' for your CSV
      
      let amount = 0;
      let type = 'debit';

      // 1. Read explicit Debit/Credit columns
      const debit = parseFloat((normalizedRow['debit'] || "0").toString().replace(/,/g, ''));
      const credit = parseFloat((normalizedRow['credit'] || "0").toString().replace(/,/g, ''));
      
      // 2. Read 'Amount' column
      const rawAmt = parseFloat((normalizedRow['amount'] || "0").toString().replace(/,/g, ''));

      // 3. Logic to determine Type
      const drCrColumn = normalizedRow['drcr'] || normalizedRow['type'] || ""; // Read your 'DrCr' column

      if (credit > 0) { 
          amount = credit; 
          type = 'credit'; 
      } else if (debit > 0) { 
          amount = debit; 
          type = 'debit'; 
      } else { 
          // Use the 'Amount' column
          amount = Math.abs(rawAmt); 
          
          // CHECK DrCr COLUMN: If it says 'Cr' or 'Credit', mark as Income
          if (drCrColumn.toLowerCase().includes('cr') || drCrColumn.toLowerCase().includes('credit')) {
              type = 'credit';
          }
          // Fallback: Check description
          else if (description.toLowerCase().includes('cr ') || description.toLowerCase().includes('credit')) {
              type = 'credit';
          }
      }

      return { 
          id: Date.now() + Math.random(), 
          date, 
          description, 
          amount, 
          type, 
          category: 'General' 
      };
    }).filter(t => t.amount > 0);
  };

  // ─────────────────────────────────────────────────────────────
  // 📁 FILE PROCESSORS
  // ─────────────────────────────────────────────────────────────
  const processExcel = async (file) => {
    setProgress("Parsing Excel...");
    const buffer = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const worksheet = workbook.worksheets[0];
    if (!worksheet) throw new Error("Excel file is empty");

    const jsonData = [];
    const headers = [];
    worksheet.getRow(1).eachCell((cell, colNumber) => { headers[colNumber] = cell.text; });
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const rowData = {};
      row.eachCell((cell, colNumber) => {
        if (headers[colNumber]) {
           const val = cell.value;
           rowData[headers[colNumber]] = (typeof val === 'object' && val !== null) ? (val.result || val.text || "") : val;
        }
      });
      if (Object.keys(rowData).length > 0) jsonData.push(rowData);
    });
    return normalizeStructuredData(jsonData);
  };

  const processPDF = async (file) => {
    setProgress("Scanning PDF...");
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map(item => item.str).join(' ');
      fullText += pageText + "\n";
    }
    return parseRawText(fullText);
  };

  const processImage = async (file) => {
    setProgress("Initializing AI Vision...");
    // Tesseract Configuration for better accuracy
    const { data: { text } } = await Tesseract.recognize(file, 'eng', { 
      logger: m => { if (m.status === 'recognizing text') setProgress(`Reading... ${(m.progress * 100).toFixed(0)}%`); }
    });
    return parseRawText(text);
  };

  const processCSV = (file) => {
    return new Promise((resolve, reject) => {
      Papa.parse(file, { 
        header: true, 
        skipEmptyLines: true, 
        complete: (results) => resolve(normalizeStructuredData(results.data)), 
        error: (err) => reject(err) 
      });
    });
  };

  const processFile = async (file) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setSuccessCount(0);
    setProgress("Analyzing...");

    try {
      let transactions = [];
      const ext = file.name.split('.').pop().toLowerCase();

      if (['xlsx'].includes(ext)) transactions = await processExcel(file);
      else if (ext === 'csv') transactions = await processCSV(file);
      else if (ext === 'pdf') transactions = await processPDF(file);
      else if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) transactions = await processImage(file);
      else throw new Error("Unsupported format.");

      setSuccessCount(transactions.length);
      onTransactions(transactions);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to process file.");
    } finally {
      setLoading(false);
      setProgress("");
    }
  };

  const handleInput = (e) => processFile(e.target.files[0]);
  const handleDrop = useCallback((e) => { e.preventDefault(); setIsDragging(false); processFile(e.dataTransfer.files[0]); }, []);

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-3xl p-10 text-center transition-all duration-300 cursor-pointer ${
          isDragging ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 scale-105' : 'border-gray-300 dark:border-gray-700 hover:border-emerald-500 hover:bg-gray-50 dark:hover:bg-gray-800'
        }`}
      >
        <input type="file" accept=".csv,.xlsx,.pdf,.png,.jpg,.jpeg" onChange={handleInput} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20" />
        <div className="flex flex-col items-center gap-4 relative z-10">
          <div className={`p-5 rounded-full transition-all duration-500 ${loading ? 'bg-emerald-100 scale-110' : 'bg-white dark:bg-gray-700'}`}>
            {loading ? <Loader2 className="w-10 h-10 text-emerald-600 animate-spin" /> : successCount > 0 ? <CheckCircle className="w-10 h-10 text-emerald-600" /> : <Upload className="w-10 h-10 text-gray-500 dark:text-gray-400" />}
          </div>
          <div>
            <h3 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">{loading ? "Processing..." : successCount > 0 ? "Success!" : "Drop your Statement"}</h3>
            {loading ? <p className="text-emerald-600 font-bold text-sm animate-pulse">{progress}</p> : <div className="text-gray-500 dark:text-gray-400 text-sm space-y-1"><p>CSV, Excel, PDF, Screenshots</p></div>}
          </div>
        </div>
      </div>
      {error && <div className="p-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300 rounded-xl flex items-center gap-3 border border-red-100 dark:border-red-800/50"><AlertCircle className="w-6 h-6 flex-shrink-0" /><span className="font-semibold text-sm">{error}</span></div>}
      {successCount > 0 && !loading && <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 rounded-xl flex justify-center border border-emerald-100 dark:border-emerald-800/50"><span className="font-bold text-sm">Successfully extracted {successCount} transactions.</span></div>}
    </div>
  );
}