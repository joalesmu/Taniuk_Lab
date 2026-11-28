/*
 * XLSX Lite para Taniuk Lab 0.2.
 * Lee y modifica valores de celdas conservando el resto del paquete XLSX:
 * hojas, relaciones, estilos, instrucciones y metadatos originales.
 * Usa JSZip (incluido localmente) y DOMParser/XMLSerializer del navegador.
 * No intenta implementar fórmulas, macros ni todas las variantes de OOXML.
 */
(function () {
  'use strict';
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const PKG_REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const parser = new DOMParser();
  const serializer = new XMLSerializer();

  function xml(text, label) {
    const doc = parser.parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error(`No se pudo leer el XML de ${label}.`);
    return doc;
  }
  function descendants(node, local) {
    return Array.from(node.getElementsByTagNameNS('*', local));
  }
  function first(node, local) {
    return descendants(node, local)[0] || null;
  }
  function colIndex(ref) {
    const letters = String(ref || '').match(/^[A-Z]+/i)?.[0]?.toUpperCase() || '';
    let n = 0;
    for (const ch of letters) n = n * 26 + ch.charCodeAt(0) - 64;
    return n;
  }
  function colName(n) {
    let s = '';
    while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function relativeTarget(base, target) {
    if (target.startsWith('/')) return target.slice(1);
    const parts = base.split('/'); parts.pop();
    for (const p of target.split('/')) {
      if (!p || p === '.') continue;
      if (p === '..') parts.pop(); else parts.push(p);
    }
    return parts.join('/');
  }
  function textRuns(node) {
    return descendants(node, 't').map(t => t.textContent || '').join('');
  }
  function getCellValue(cell, shared) {
    const type = cell.getAttribute('t');
    if (type === 'inlineStr') return textRuns(cell);
    const v = first(cell, 'v');
    if (!v) return '';
    const raw = v.textContent || '';
    if (type === 's') return shared[Number(raw)] ?? '';
    if (type === 'b') return raw === '1';
    return raw;
  }
  function serializeDoc(doc) {
    let out = serializer.serializeToString(doc);
    if (!out.startsWith('<?xml')) out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + out;
    return out;
  }

  class WorkbookLite {
    constructor(zip, sheetDefs, shared) {
      this.zip = zip;
      this.sheetDefs = sheetDefs;
      this.shared = shared;
      this.sheets = new Map();
      this.dirty = new Set();
    }
    static async fromFile(file) {
      if (!window.JSZip) throw new Error('No se cargó JSZip. Revisa que vendor/jszip.min.js esté disponible.');
      const zip = await JSZip.loadAsync(file);
      const wbPath = 'xl/workbook.xml';
      const relPath = 'xl/_rels/workbook.xml.rels';
      const wbFile = zip.file(wbPath), relFile = zip.file(relPath);
      if (!wbFile || !relFile) throw new Error('El archivo no parece ser un libro XLSX válido.');
      const wbDoc = xml(await wbFile.async('text'), wbPath);
      const relDoc = xml(await relFile.async('text'), relPath);
      const rels = new Map();
      descendants(relDoc, 'Relationship').forEach(r => rels.set(r.getAttribute('Id'), r.getAttribute('Target')));
      const sheetDefs = descendants(wbDoc, 'sheet').map(s => {
        const rid = s.getAttributeNS(REL_NS, 'id') || s.getAttribute('r:id');
        const target = rels.get(rid);
        if (!target) throw new Error(`No se encontró la relación de la hoja ${s.getAttribute('name')}.`);
        return { name: s.getAttribute('name'), path: relativeTarget(wbPath, target), state: s.getAttribute('state') || 'visible' };
      });
      if (!sheetDefs.length) throw new Error('El archivo no contiene hojas de cálculo.');
      let shared = [];
      const sharedFile = zip.file('xl/sharedStrings.xml');
      if (sharedFile) {
        const sharedDoc = xml(await sharedFile.async('text'), 'sharedStrings.xml');
        shared = descendants(sharedDoc, 'si').map(si => textRuns(si));
      }
      const book = new WorkbookLite(zip, sheetDefs, shared);
      for (const def of sheetDefs) await book.loadSheet(def);
      return book;
    }
    async loadSheet(def) {
      const file = this.zip.file(def.path);
      if (!file) throw new Error(`No se encontró la hoja ${def.name}.`);
      const raw = await file.async('text');
      const doc = xml(raw, def.path);
      const rows = new Map();
      const sheetData = first(doc, 'sheetData');
      if (sheetData) {
        descendants(sheetData, 'row').forEach(rowEl => {
          const rowNo = Number(rowEl.getAttribute('r'));
          if (!rowNo) return;
          const vals = new Map();
          Array.from(rowEl.childNodes).filter(n => n.nodeType === 1 && n.localName === 'c').forEach(cell => {
            const idx = colIndex(cell.getAttribute('r'));
            if (idx) vals.set(idx, getCellValue(cell, this.shared));
          });
          rows.set(rowNo, vals);
        });
      }
      this.sheets.set(def.name, { ...def, raw, doc, rows });
    }
    sheetNames() { return this.sheetDefs.map(x => x.name); }
    getSheet(name) { return this.sheets.get(name) || null; }
    getRows(name) {
      const sh = this.getSheet(name); if (!sh) return [];
      return [...sh.rows.entries()].sort((a,b)=>a[0]-b[0]).map(([number, cells]) => {
        const values = {};
        for (const [col, value] of cells) values[colName(col)] = value;
        return { number, values };
      });
    }
    getMaxRow(name) {
      const sh = this.getSheet(name); if (!sh) return 0;
      let max = 0; for (const rowNo of sh.rows.keys()) if (rowNo > max) max = rowNo;
      return max;
    }
    setCell(name, rowNo, colNo, value) {
      const sh = this.getSheet(name); if (!sh) throw new Error(`No existe la hoja ${name}.`);
      if (!Number.isInteger(rowNo) || rowNo < 1 || !Number.isInteger(colNo) || colNo < 1) throw new Error('Referencia de celda no válida.');
      const doc = sh.doc;
      const sheetData = first(doc, 'sheetData');
      if (!sheetData) throw new Error(`La hoja ${name} no tiene sheetData.`);
      let rowEl = descendants(sheetData, 'row').find(r => Number(r.getAttribute('r')) === rowNo);
      if (!rowEl) {
        rowEl = doc.createElementNS(NS, 'row'); rowEl.setAttribute('r', String(rowNo));
        const next = descendants(sheetData, 'row').find(r => Number(r.getAttribute('r')) > rowNo);
        sheetData.insertBefore(rowEl, next || null);
      }
      const ref = `${colName(colNo)}${rowNo}`;
      let cell = Array.from(rowEl.childNodes).find(n => n.nodeType === 1 && n.localName === 'c' && n.getAttribute('r') === ref);
      if (!cell) {
        cell = doc.createElementNS(NS, 'c'); cell.setAttribute('r', ref);
        const next = Array.from(rowEl.childNodes).find(n => n.nodeType === 1 && n.localName === 'c' && colIndex(n.getAttribute('r')) > colNo);
        rowEl.insertBefore(cell, next || null);
      }
      while (cell.firstChild) cell.removeChild(cell.firstChild);
      const s = value == null ? '' : String(value);
      if (s !== '') {
        cell.setAttribute('t', 'inlineStr');
        const is = doc.createElementNS(NS, 'is');
        const t = doc.createElementNS(NS, 't');
        t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
        t.textContent = s;
        is.appendChild(t); cell.appendChild(is);
      } else {
        cell.removeAttribute('t');
      }
      if (!sh.rows.has(rowNo)) sh.rows.set(rowNo, new Map());
      sh.rows.get(rowNo).set(colNo, s);
      this.dirty.add(name);
    }
    appendRow(name, headerRowNo, columns, valuesByCol) {
      const sh = this.getSheet(name);
      if (!sh) throw new Error(`No existe la hoja ${name}.`);
      const rowNo = this.getMaxRow(name) + 1;
      if (rowNo <= headerRowNo) throw new Error('No hay espacio válido para agregar el registro.');
      for (const col of columns || []) {
        const value = valuesByCol && valuesByCol[col.col];
        // Los identificadores del catálogo se asignan en su procedimiento administrativo.
        if (/^(ID(?:_|$)|UUID(?:_|$)|CLAVE_ID(?:_|$))/i.test(String(col.header || ''))) continue;
        if (value != null && String(value) !== '') this.setCell(name, rowNo, Number(col.col), value);
      }
      const maxCol = Math.max(1, ...(columns || []).map(x => Number(x.col) || 1));
      this.expandDimensions(name, rowNo, maxCol);
      return rowNo;
    }
    // Compatibilidad con llamadas antiguas: encabezados en la primera fila.
    addRow(name, objectByHeader) {
      const rows = this.getRows(name);
      const header = rows.find(r => r.number === 1)?.values || {};
      const columns = Object.entries(header).map(([letter, label]) => ({ col: colIndex(letter), header: String(label || '') }));
      const values = {};
      for (const col of columns) values[col.col] = objectByHeader && objectByHeader[col.header];
      return this.appendRow(name, 1, columns, values);
    }
    expandDimensions(name, maxRow, maxCol) {
      const sh = this.getSheet(name); if (!sh) return;
      const dim = first(sh.doc, 'dimension');
      const oldDim = dim ? String(dim.getAttribute('ref') || 'A1').split(':') : ['A1'];
      const start = oldDim[0] || 'A1';
      const ref = `${start}:${colName(maxCol)}${maxRow}`;
      if (dim) dim.setAttribute('ref', ref);
      const autofilter = first(sh.doc, 'autoFilter');
      if (autofilter) {
        const old = String(autofilter.getAttribute('ref') || start).split(':');
        autofilter.setAttribute('ref', `${old[0] || start}:${colName(maxCol)}${maxRow}`);
      }
      this.dirty.add(name);
    }
    async toBlob() {
      for (const name of this.dirty) {
        const sh = this.getSheet(name);
        this.zip.file(sh.path, serializeDoc(sh.doc));
      }
      return this.zip.generateAsync({ type: 'blob', mimeType: CONTENT_TYPE, compression: 'DEFLATE', compressionOptions: { level: 5 } });
    }
  }

  window.XlsxLite = { fromFile: file => WorkbookLite.fromFile(file), colIndex, colName };
})();
