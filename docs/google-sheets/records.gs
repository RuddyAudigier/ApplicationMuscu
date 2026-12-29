/**
 * Script du Google Sheet qui reçoit les records envoyés par MyMuscle.
 *
 * Format attendu d'un onglet d'exercice (comme « Curl poulie ») : des blocs de 4 colonnes,
 *   ligne 1 : nom de la variante (ex. « TOUCH AND GO ») dans la 1re colonne du bloc ;
 *   ligne 2 : « RM | Poids | Date » dans les 3 colonnes suivantes ;
 *   lignes 3+ : le nombre de reps dans la colonne RM.
 * L'onglet et le bloc sont trouvés par leur nom (majuscules, accents et ponctuation ignorés).
 * Une case Poids/Date n'est remplie que si elle est vide ou si l'appli a un poids plus lourd pour ce
 * nombre de reps. Comme « Mes records » dans l'appli, une case battue par une autre ligne du même bloc
 * (autant de reps ou plus et autant de poids ou plus, l'un des deux strictement : 18 kg à 5 reps
 * battu par 22 kg à 6 reps) est vidée. Couleurs et mise en forme restent.
 * Onglet absent : copie de « Template - Tableau des PRs ». Variante absente : premier bloc sans nom,
 * sinon nouveau bloc à droite.
 *
 * Installation (une seule fois, sur ordinateur) :
 *  1. Depuis le Google Sheet : Extensions > Apps Script.
 *  2. Remplace tout le contenu de Code.gs par ce fichier, puis enregistre (Ctrl+S).
 *  3. Déployer > Nouveau déploiement > roue dentée > « Application Web ».
 *     Exécuter en tant que : Moi. Qui a accès : Tout le monde. Déployer.
 *  4. Autorise l'accès (Paramètres avancés > Accéder au projet si Google avertit).
 *  5. Copie l'URL de l'application Web (…/exec) et colle-la dans MyMuscle > Records > Google Sheets.
 * Après une modification du script : Déployer > Gérer les déploiements > crayon > Nouvelle version.
 */

// ID du Sheet, seulement si le script n'a pas été créé depuis le Sheet (Extensions > Apps Script).
var SHEET_ID = '';
var TEMPLATE = 'Template - Tableau des PRs';
var HEADER_ROW = 2;
var FIRST_ROW = 3;

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var book = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
    if (!book) throw new Error('Projet non relié au Sheet : colle son ID dans SHEET_ID.');
    var result = { ok: true, written: 0, cleared: 0, createdTabs: [], createdBlocks: [] };
    data.exercises.forEach(function (exercise) {
      writeExercise(book, exercise, result);
    });
    return reply(result);
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

/** Remplit l'onglet de l'exercice, créé depuis le template s'il n'existe pas. */
function writeExercise(book, exercise, result) {
  var sheet = findSheet(book, exercise.name);
  var fresh = !sheet;
  if (fresh) {
    sheet = createSheet(book, exercise.name);
    result.createdTabs.push(exercise.name);
  }
  var blocks = findBlocks(sheet);
  exercise.variants.forEach(function (variant) {
    var block = blocks.filter(function (b) { return same(b.label, variant.name); })[0];
    if (!block) {
      block = blocks.filter(function (b) { return norm(b.label) === ''; })[0];
      if (block) {
        block.label = variant.name;
        sheet.getRange(1, block.labelCol).setValue(variant.name);
      } else {
        block = addBlock(sheet, blocks, variant.name);
      }
      if (!fresh) result.createdBlocks.push(exercise.name + ' · ' + variant.name);
    }
    var counts = writeBlock(sheet, block, variant.records);
    result.written += counts.written;
    result.cleared += counts.cleared;
  });
}

/**
 * Poids et dates d'un bloc : une ligne RM prend le record de l'appli si elle est vide ou plus légère,
 * puis les cases battues par une autre ligne du bloc sont vidées. Renvoie les cases écrites et vidées.
 */
function writeBlock(sheet, block, records) {
  var last = sheet.getLastRow();
  if (last < FIRST_ROW) return { written: 0, cleared: 0 };
  var count = last - FIRST_ROW + 1;
  var byReps = {};
  records.forEach(function (r) { byReps[r[0]] = r; });
  var reps = sheet.getRange(FIRST_ROW, block.rmCol, count, 1).getValues();
  var values = sheet.getRange(FIRST_ROW, block.rmCol + 1, count, 2).getValues();
  // Poids retenu par ligne RM : celui de la case, ou le record de l'appli s'il est plus lourd (à écrire).
  var rows = [];
  reps.forEach(function (row, i) {
    var n = Number(row[0]);
    if (row[0] === '' || !isFinite(n)) return;
    var current = values[i][0];
    var kg = current === '' ? NaN : Number(String(current).replace(',', '.'));
    var rec = byReps[n];
    if (rec && !(isFinite(kg) && kg >= rec[1])) rows.push({ i: i, reps: n, kg: rec[1], rec: rec });
    else if (isFinite(kg)) rows.push({ i: i, reps: n, kg: kg, rec: null });
  });
  var written = 0;
  var cleared = 0;
  rows.forEach(function (r) {
    var beaten = rows.some(function (o) {
      return o !== r && o.reps >= r.reps && o.kg >= r.kg && (o.reps > r.reps || o.kg > r.kg);
    });
    // Case par case : les autres lignes du bloc ne sont pas réécrites.
    if (beaten) {
      if (values[r.i][0] === '') return;
      sheet.getRange(FIRST_ROW + r.i, block.rmCol + 1, 1, 2).clearContent();
      cleared++;
      return;
    }
    if (!r.rec) return;
    sheet.getRange(FIRST_ROW + r.i, block.rmCol + 1, 1, 2).setValues([[r.rec[1], toDate(r.rec[2])]]);
    sheet.getRange(FIRST_ROW + r.i, block.rmCol + 2).setNumberFormat('dd/mm/yyyy');
    written++;
  });
  return { written: written, cleared: cleared };
}

/** Blocs de l'onglet : chaque « RM » de la ligne 2, avec le nom de variante juste à gauche en ligne 1. */
function findBlocks(sheet) {
  var width = sheet.getLastColumn();
  if (width < 2) return [];
  var head = sheet.getRange(HEADER_ROW, 1, 1, width).getValues()[0];
  var labels = sheet.getRange(1, 1, 1, width).getValues()[0];
  var blocks = [];
  head.forEach(function (cell, i) {
    if (i > 0 && same(cell, 'RM')) blocks.push({ labelCol: i, rmCol: i + 1, label: String(labels[i - 1]) });
  });
  return blocks;
}

/** Nouveau bloc à droite du dernier, copié du premier (mise en forme comprise) puis vidé. */
function addBlock(sheet, blocks, name) {
  var rows = Math.max(sheet.getLastRow(), FIRST_ROW);
  var block;
  if (blocks.length === 0) {
    block = { labelCol: 1, rmCol: 2, label: name };
    sheet.getRange(HEADER_ROW, 2, 1, 3).setValues([['RM', 'Poids', 'Date']]).setFontWeight('bold');
    var reps = [];
    for (var r = 1; r <= 30; r++) reps.push([r]);
    sheet.getRange(FIRST_ROW, 2, 30, 1).setValues(reps);
  } else {
    var first = blocks[0];
    var start = blocks[blocks.length - 1].labelCol + 4;
    var missing = start + 3 - sheet.getMaxColumns();
    if (missing > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), missing);
    sheet.getRange(1, first.labelCol, rows, 4).copyTo(sheet.getRange(1, start));
    sheet.getRange(FIRST_ROW, start + 2, rows - FIRST_ROW + 1, 2).clearContent();
    block = { labelCol: start, rmCol: start + 1, label: name };
  }
  sheet.getRange(1, block.labelCol).setValue(name);
  blocks.push(block);
  return block;
}

/** Copie du template renommée ; onglet vide si le template n'existe pas. */
function createSheet(book, name) {
  var template = book.getSheetByName(TEMPLATE);
  if (!template) return book.insertSheet(name);
  var copy = template.copyTo(book).setName(name);
  book.setActiveSheet(copy);
  book.moveActiveSheet(book.getNumSheets());
  return copy;
}

/** Onglet du même nom, hors onglets « Template… ». */
function findSheet(book, name) {
  return book.getSheets().filter(function (s) {
    return !/^template/i.test(s.getName()) && same(s.getName(), name);
  })[0] || null;
}

/** Noms égaux sans tenir compte des majuscules, accents, espaces et ponctuation. */
function same(a, b) {
  return norm(a) !== '' && norm(a) === norm(b);
}

function norm(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function toDate(iso) {
  var d = String(iso).split('-');
  return new Date(Number(d[0]), Number(d[1]) - 1, Number(d[2]));
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
