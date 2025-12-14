import React, { useState, useRef } from 'react'
import { Upload, Loader2, X, Download, RotateCcw } from 'lucide-react'
import { Button } from './components/ui/button'
import { Input } from './components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './components/ui/table'
import { Alert, AlertDescription } from './components/ui/alert'
import { DatePicker } from './components/DatePicker'

// Helper function to parse various date formats and convert to YYYY-MM-DD
function parseDateToYYYYMMDD(dateStr) {
  if (!dateStr) return ''
  
  dateStr = dateStr.trim()
  
  // Already in YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr
  }
  
  // YYMMDD format (6 digits) - e.g., "220101" -> "2022-01-01"
  if (/^\d{6}$/.test(dateStr)) {
    const year = '20' + dateStr.substring(0, 2)
    const month = dateStr.substring(2, 4)
    const day = dateStr.substring(4, 6)
    return `${year}-${month}-${day}`
  }
  
  // MM/DD/YYYY format
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateStr)) {
    const parts = dateStr.split('/')
    const month = parts[0].padStart(2, '0')
    const day = parts[1].padStart(2, '0')
    const year = parts[2]
    return `${year}-${month}-${day}`
  }
  
  // DD/MM/YYYY format (European)
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateStr)) {
    const parts = dateStr.split('/')
    const day = parts[0].padStart(2, '0')
    const month = parts[1].padStart(2, '0')
    const year = parts[2]
    // Validate by trying to create a date
    const testDate = new Date(`${year}-${month}-${day}`)
    if (!isNaN(testDate.getTime()) && testDate.getDate() == parts[0] && testDate.getMonth() + 1 == parts[1]) {
      return `${year}-${month}-${day}`
    }
  }
  
  // MM-DD-YYYY format
  if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(dateStr)) {
    const parts = dateStr.split('-')
    const month = parts[0].padStart(2, '0')
    const day = parts[1].padStart(2, '0')
    const year = parts[2]
    return `${year}-${month}-${day}`
  }
  
  // Try JavaScript Date parsing as fallback
  try {
    const date = new Date(dateStr)
    if (!isNaN(date.getTime())) {
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      return `${year}-${month}-${day}`
    }
  } catch (e) {
    // Ignore parsing errors
  }
  
  return dateStr // Return as-is if we can't parse it
}

function App() {
  const [rows, setRows] = useState([
    { id: Date.now(), gtin: '', production_date: '', batch_lot: '' }
  ])
  const [isGenerating, setIsGenerating] = useState(false)
  const [results, setResults] = useState(null)
  const [zipData, setZipData] = useState(null)
  const [zipFilename, setZipFilename] = useState(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const fileInputRef = useRef(null)

  const addRow = () => {
    setRows([...rows, { id: Date.now(), gtin: '', production_date: '', batch_lot: '' }])
  }

  const removeRow = (id) => {
    setRows(rows.filter(row => row.id !== id))
  }

  const updateRow = (id, field, value) => {
    setRows(rows.map(row => 
      row.id === id ? { ...row, [field]: value } : row
    ))
  }

  const clearTable = () => {
    setRows([{ id: Date.now(), gtin: '', production_date: '', batch_lot: '' }])
    setResults(null)
    setZipData(null)
    // Reset file input when clearing
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const collectTableData = () => {
    return rows
      .filter(row => row.gtin || row.production_date || row.batch_lot)
      .map(row => ({
        gtin: row.gtin.trim(),
        production_date: row.production_date.trim(),
        batch_lot: row.batch_lot.trim()
      }))
  }

  const canGenerate = collectTableData().length > 0

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragOver(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)
    const files = e.dataTransfer.files
    if (files.length > 0 && (files[0].type === 'text/csv' || files[0].name.endsWith('.csv'))) {
      processCSVFile(files[0])
      // Reset file input after drop
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (file) {
      processCSVFile(file)
    }
    // Reset the input so the same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const processCSVFile = async (file) => {
    const formData = new FormData()
    formData.append('file', file)

    try {
      const response = await fetch('/api/parse-csv', {
        method: 'POST',
        body: formData
      })

      const data = await response.json()

      if (data.success) {
        const newRows = data.rows.map((row, idx) => ({
          id: Date.now() + idx,
          gtin: row.gtin || '',
          production_date: parseDateToYYYYMMDD(row.production_date || ''),
          batch_lot: row.batch_lot || ''
        }))
        setRows(newRows.length > 0 ? newRows : [{ id: Date.now(), gtin: '', production_date: '', batch_lot: '' }])
        setResults(null)
        // Reset file input after successful processing
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
      } else {
        alert('Error parsing CSV: ' + (data.errors ? data.errors.join(', ') : data.error))
        // Reset file input even on error so user can retry
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
      }
    } catch (error) {
      alert('Error uploading CSV: ' + error.message)
    }
  }

  const generateBarcodes = async () => {
    const tableData = collectTableData()

    if (tableData.length === 0) {
      alert('Please add at least one row of data')
      return
    }

    setIsGenerating(true)
    setResults(null)

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ rows: tableData })
      })

      const data = await response.json()

      if (data.success) {
        setResults(data.results)
        setZipData(data.zip.data)
        setZipFilename(data.zip.filename)
        
        // Scroll to results
        setTimeout(() => {
          const resultsSection = document.getElementById('results-section')
          if (resultsSection) {
            resultsSection.scrollIntoView({ behavior: 'smooth' })
          }
        }, 100)
      } else {
        alert('Error generating barcodes: ' + data.error)
      }
    } catch (error) {
      alert('Error: ' + error.message)
    } finally {
      setIsGenerating(false)
    }
  }

  const downloadZip = () => {
    if (!zipData) {
      alert('No ZIP file available')
      return
    }

    const byteCharacters = atob(zipData)
    const byteNumbers = new Array(byteCharacters.length)
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i)
    }
    const byteArray = new Uint8Array(byteNumbers)
    const blob = new Blob([byteArray], { type: 'application/zip' })

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = zipFilename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const resetForm = () => {
    clearTable()
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const failedResults = results ? results.filter(r => !r.success) : []
  const successfulResults = results ? results.filter(r => r.success) : []
  const summary = results ? {
    total: results.length,
    successful: successfulResults.length,
    failed: failedResults.length
  } : null

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6">
      <header className="mb-4">
        <h1 className="text-xl font-mono font-bold tracking-tight mb-0.5">GS1-128 Barcode Generator</h1>
        <p className="text-xs text-muted-foreground">Generate barcodes from CSV or manual entry</p>
      </header>

      <main className="space-y-4">
        {/* CSV Upload Section */}
        <Card className="border-0 shadow-none">
          <CardHeader>
            <CardTitle>Upload CSV</CardTitle>
            <CardDescription>
              CSV should have columns: GTIN, Production Date (MM/DD/YYYY or YYYY-MM-DD), Batch/Lot
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className={`border-2 border-dashed rounded-md p-4 text-center cursor-pointer transition-colors ${
                isDragOver 
                  ? 'border-primary bg-primary/5' 
                  : 'border-input hover:bg-accent'
              }`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileSelect}
              />
              <div className="flex flex-col items-center justify-center">
                <Upload className="mb-1.5 h-6 w-6 text-muted-foreground" />
                <p className="text-xs font-medium">Click or drag CSV file here</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Manual Entry Section */}
        <Card className="border-0 shadow-none">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Manual Entry</CardTitle>
                <CardDescription>
                  Add rows manually or edit imported data
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={addRow}>
                  + Add Row
                </Button>
                <Button variant="secondary" size="sm" onClick={clearTable}>
                  Clear
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>GTIN (14 digits)</TableHead>
                    <TableHead>Production Date</TableHead>
                    <TableHead>Batch/Lot</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <Input
                          value={row.gtin}
                          onChange={(e) => updateRow(row.id, 'gtin', e.target.value)}
                          placeholder="12345678901234"
                        />
                      </TableCell>
                      <TableCell>
                        <DatePicker
                          value={row.production_date}
                          onChange={(value) => updateRow(row.id, 'production_date', value)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={row.batch_lot}
                          onChange={(e) => updateRow(row.id, 'batch_lot', e.target.value)}
                          placeholder="BATCH001"
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeRow(row.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Generate Button */}
        <Button 
          className="w-full relative overflow-hidden bg-white hover:bg-white/90 text-black border-0 h-12 barcode-button" 
          onClick={generateBarcodes}
          disabled={!canGenerate || isGenerating}
        >
          <div className="barcode-pattern"></div>
          <span className="relative z-10 bg-white px-4 py-1.5 rounded-md transition-colors duration-200 hover:bg-blue-50">
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                Generating barcodes...
              </>
            ) : (
              'Generate Barcodes'
            )}
          </span>
        </Button>

        {/* Results Section */}
        {results && (
          <Card id="results-section">
            <CardHeader>
              <CardTitle>Results</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Summary */}
              {summary && (
                <Alert className={summary.failed > 0 ? 'border-destructive/50 p-3' : 'p-3'}>
                  <AlertDescription className="text-xs">
                    Generated {summary.successful} of {summary.total} barcodes successfully
                    {summary.failed > 0 && ` (${summary.failed} failed)`}
                  </AlertDescription>
                </Alert>
              )}

              {/* Errors */}
              {failedResults.length > 0 && (
                <Alert variant="destructive" className="p-3">
                  <AlertDescription className="text-xs">
                    <strong>Errors:</strong>
                    <div className="mt-1.5 space-y-0.5">
                      {failedResults.map((result, idx) => (
                        <div key={idx} className="text-xs">
                          Row {result.row_number}: {result.error}
                        </div>
                      ))}
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {/* Preview Grid */}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
                {results.map((result, idx) => (
                  <Card key={idx} className={result.success ? '' : 'border-destructive/50'}>
                    <CardContent className="p-2.5 text-center">
                      {result.success ? (
                        <>
                          <img 
                            src={result.barcode.image_url} 
                            alt="Barcode" 
                            className="mb-1.5 max-w-full h-auto mx-auto"
                          />
                          <p className="text-xs text-muted-foreground mt-1.5 break-words leading-tight">
                            {result.barcode.human_readable}
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="text-xs text-destructive mt-1.5 leading-tight">
                            <strong>Row {result.row_number}</strong>
                            <br />
                            {result.error}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1.5 break-words leading-tight">
                            GTIN: {result.data?.gtin || 'N/A'}<br />
                            Date: {result.data?.production_date || 'N/A'}<br />
                            Lot: {result.data?.batch_lot || 'N/A'}
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 pt-1">
                <Button 
                  className="flex-1" 
                  size="sm"
                  onClick={downloadZip}
                  disabled={!zipData}
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download ZIP
                </Button>
                <Button variant="secondary" size="sm" onClick={resetForm}>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  Reset Form
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}

export default App
