import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportColumn {
  header: string;
  key: string;
  width?: number;
}

export interface ExportOptions {
  filename: string;
  title?: string;
  subtitle?: string;
  columns: ExportColumn[];
  data: any[];
  orientation?: 'portrait' | 'landscape';
}

@Injectable({
  providedIn: 'root'
})
export class ExportService {

  constructor() { }

  /**
   * Export data to Excel (.xlsx)
   */
  exportToExcel(options: ExportOptions): void {
    const { filename, title, columns, data } = options;

    // Prepare data for Excel
    const excelData = data.map(row => {
      const rowData: any = {};
      columns.forEach(col => {
        rowData[col.header] = this.getNestedValue(row, col.key);
      });
      return rowData;
    });

    // Create worksheet
    const worksheet = XLSX.utils.json_to_sheet(excelData);

    // Style columns width
    const colWidths = columns.map(col => ({ wch: col.width || 15 }));
    worksheet['!cols'] = colWidths;

    // Create workbook
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, title || 'Données');

    // Export
    const fileName = `${filename}_${this.getDateString()}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  }

  /**
   * Export data to PDF
   */
  exportToPDF(options: ExportOptions): void {
    const { filename, title, subtitle, columns, data, orientation = 'landscape' } = options;

    // Create PDF document
    const doc = new jsPDF({
      orientation: orientation,
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    let yPosition = 15;

    // Add title
    if (title) {
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(3, 83, 151);
      doc.text(title, pageWidth / 2, yPosition, { align: 'center' });
      yPosition += 7;
    }

    // Add subtitle
    if (subtitle) {
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      doc.text(subtitle, pageWidth / 2, yPosition, { align: 'center' });
      yPosition += 5;
    }

    // Add date
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(`Généré le: ${this.getFormattedDate()}`, pageWidth / 2, yPosition, { align: 'center' });
    yPosition += 8;

    // Prepare table data
    const headers = columns.map(col => col.header);
    const rows = data.map(row => columns.map(col => {
      const value = this.getNestedValue(row, col.key);
      return value !== null && value !== undefined && value !== '' ? String(value) : '-';
    }));

    // Calculate optimal column widths
    const tableWidth = pageWidth - 20; // margins
    const totalDefinedWidth = columns.reduce((sum, col) => sum + (col.width || 0), 0);
    const colWidths = columns.map(col => {
      if (col.width) {
        return (col.width / totalDefinedWidth) * tableWidth;
      }
      return tableWidth / columns.length;
    });

    // Generate table with autoTable
    autoTable(doc, {
      startY: yPosition,
      head: [headers],
      body: rows,
      theme: 'striped',
      styles: {
        fontSize: 8,
        cellPadding: 2.5,
        lineColor: [220, 220, 220],
        lineWidth: 0.3,
        font: 'helvetica',
        textColor: [40, 40, 40],
        valign: 'middle',
        halign: 'left',
        overflow: 'linebreak',
        cellWidth: 'wrap'
      },
      headStyles: {
        fillColor: [30, 58, 95],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
        halign: 'center',
        cellPadding: 3
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      },
      columnStyles: this.getColumnStylesAuto(columns, colWidths),
      margin: { left: 10, right: 10, top: 10, bottom: 15 },
      tableWidth: 'auto',
      didDrawPage: (data: any) => {
        // Footer on each page
        const pageCount = doc.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(130, 130, 130);
        doc.text(
          `Page ${data.pageNumber} / ${pageCount}`,
          pageWidth / 2,
          doc.internal.pageSize.getHeight() - 8,
          { align: 'center' }
        );
      }
    });

    // Save PDF
    const fileName = `${filename}_${this.getDateString()}.pdf`;
    doc.save(fileName);
  }

  /**
   * Get nested value from object
   */
  private getNestedValue(obj: any, path: string): any {
    if (!path) return '';

    // Handle function-like syntax (e.g., "employee.prenom + ' ' + employee.nom")
    if (path.includes('+')) {
      const parts = path.split('+').map(p => p.trim().replace(/['"]/g, ''));
      return parts.map(part => {
        if (part.startsWith('employee.') || part.includes('.')) {
          return this.getNestedValue(obj, part);
        }
        return part;
      }).join('');
    }

    return path.split('.').reduce((acc, key) => {
      if (acc === null || acc === undefined) return '';
      return acc[key];
    }, obj);
  }

  /**
   * Get column styles for PDF
   */
  private getColumnStyles(columns: ExportColumn[]): { [key: number]: any } {
    const styles: { [key: number]: any } = {};
    columns.forEach((col, index) => {
      if (col.width) {
        styles[index] = { cellWidth: col.width * 0.35 };
      }
    });
    return styles;
  }

  /**
   * Get auto column styles for PDF with calculated widths
   */
  private getColumnStylesAuto(columns: ExportColumn[], colWidths: number[]): { [key: number]: any } {
    const styles: { [key: number]: any } = {};
    columns.forEach((col, index) => {
      styles[index] = {
        cellWidth: colWidths[index],
        halign: index === 0 ? 'center' : 'left'
      };
    });
    return styles;
  }

  /**
   * Get date string for filename
   */
  private getDateString(): string {
    const now = new Date();
    return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  }

  /**
   * Get formatted date for display
   */
  private getFormattedDate(): string {
    return new Date().toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
