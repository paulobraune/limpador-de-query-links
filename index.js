const express = require('express');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const csv = require('csv-parser');
const { createObjectCsvWriter } = require('csv-writer');

const app = express();
const PORT = 3000;

const upload = multer({ dest: 'uploads/' });

if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

if (!fs.existsSync('downloads')) {
  fs.mkdirSync('downloads');
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.get('/', (req, res) => {
  res.render('index', { originalUrl: '', cleanedUrl: '', error: '' });
});

app.post('/clean', (req, res) => {
  const { url } = req.body;

  if (!url) {
    return res.render('index', {
      originalUrl: '',
      cleanedUrl: '',
      error: 'Por favor, insira um URL'
    });
  }

  try {
    const urlObj = new URL(url);
    const cleanedUrl = `${urlObj.protocol}//${urlObj.host}${urlObj.pathname}`;

    res.render('index', {
      originalUrl: url,
      cleanedUrl: cleanedUrl,
      error: ''
    });
  } catch (error) {
    res.render('index', {
      originalUrl: url,
      cleanedUrl: '',
      error: 'URL inválido. Por favor, insira um URL válido.'
    });
  }
});

app.post('/clean-csv', upload.single('csvFile'), async (req, res) => {
  if (!req.file) {
    return res.render('index', {
      originalUrl: '',
      cleanedUrl: '',
      error: 'Por favor, faça upload de um arquivo CSV'
    });
  }

  const results = [];
  const filePath = req.file.path;
  const timestamp = Date.now();
  const outputPath = path.join(__dirname, 'downloads', `cleaned_${timestamp}.csv`);

  try {
    await new Promise((resolve, reject) => {
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (data) => {
          const firstColumn = Object.values(data)[0];
          let cleanedUrl = firstColumn;

          if (firstColumn) {
            try {
              const urlObj = new URL(firstColumn);
              cleanedUrl = `${urlObj.protocol}//${urlObj.host}${urlObj.pathname}`;
            } catch (e) {
              cleanedUrl = firstColumn;
            }
          }

          results.push({ A: cleanedUrl });
        })
        .on('end', resolve)
        .on('error', reject);
    });

    const csvWriter = createObjectCsvWriter({
      path: outputPath,
      header: [
        { id: 'A', title: 'A' }
      ]
    });

    await csvWriter.writeRecords(results);

    fs.unlinkSync(filePath);

    res.download(outputPath, 'links_limpos.csv', (err) => {
      if (err) {
        console.error('Erro ao baixar arquivo:', err);
      }
      fs.unlinkSync(outputPath);
    });

  } catch (error) {
    console.error('Erro ao processar CSV:', error);
    fs.unlinkSync(filePath);
    res.render('index', {
      originalUrl: '',
      cleanedUrl: '',
      error: 'Erro ao processar o arquivo CSV. Verifique se o formato está correto.'
    });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
