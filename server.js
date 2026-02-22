require('dotenv').config();
const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const { spawn } = require('child_process');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3002;

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('PDFファイルのみ対応しています'));
    }
  },
});

app.use(express.static(path.join(__dirname)));

// ── Claude Code CLI 呼び出し ──────────────────────────
function callClaudeCode(prompt) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.CLAUDECODE;
    const proc = spawn('claude', ['-p', '--output-format', 'text'], { env });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => { stdout += data.toString(); });
    proc.stderr.on('data', (data) => { stderr += data.toString(); });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve(stdout.trim());
      } else {
        reject(new Error(stderr.trim() || `claude exited with code ${code}`));
      }
    });

    proc.on('error', (err) => {
      reject(new Error('claude CLIの起動に失敗しました: ' + err.message));
    });

    proc.stdin.write(prompt);
    proc.stdin.end();
  });
}

// ── API エンドポイント ─────────────────────────────────
app.post('/api/evaluate', upload.array('pdfs', 5), async (req, res) => {
  try {
    const { appName, teamName } = req.body;
    const files = req.files;

    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'PDFファイルが必要です' });
    }

    // 全PDFのテキストを結合
    const texts = await Promise.all(files.map(f => pdfParse(f.buffer).then(d => d.text)));
    const combinedText = texts.join('\n\n---\n\n');

    const prompt = `あなたはチャットアプリの評価専門家です。
${appName ? `アプリ名: ${appName}` : ''}
${teamName ? `チーム名: ${teamName}` : ''}

以下はチャットアプリに関するPDFから抽出したテキストです。このテキストを分析し、3つの観点で評価してください。

## PDFテキスト
${combinedText.slice(0, 30000)}

## 評価基準

### 1. 利便性 (convenience) - 1〜5点
- UIの使いやすさ・直感性
- 機能のアクセスしやすさ
- ユーザー体験の質

### 2. 完成度 (completeness) - 1〜5点
- 実装されている機能の充実度
- バグや不具合の少なさ
- 全体的な完成レベル

### 3. アイデア・独自性 (idea) - 1〜5点
- 独自の機能やコンセプト
- 創造性・革新性
- 差別化ポイント

## 出力フォーマット

必ず以下のJSON形式のみで回答してください。説明文やMarkdownのコードブロックは不要です：

{
  "convenience": {
    "score": <1〜5の整数>,
    "reasoning": "<評価の根拠を2〜3文で>",
    "good_points": ["<良い点1>", "<良い点2>", "<良い点3>"],
    "improvement_points": ["<改善点1>", "<改善点2>"]
  },
  "completeness": {
    "score": <1〜5の整数>,
    "reasoning": "<評価の根拠を2〜3文で>",
    "good_points": ["<良い点1>", "<良い点2>", "<良い点3>"],
    "improvement_points": ["<改善点1>", "<改善点2>"]
  },
  "idea": {
    "score": <1〜5の整数>,
    "reasoning": "<評価の根拠を2〜3文で>",
    "good_points": ["<良い点1>", "<良い点2>", "<良い点3>"],
    "improvement_points": ["<改善点1>", "<改善点2>"]
  },
  "overall_comment": "<総合的な評価コメント（3〜5文）>"
}`;

    const responseText = await callClaudeCode(prompt);

    let evaluation;
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        evaluation = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('JSONが見つかりません');
      }
    } catch (parseError) {
      console.error('JSON parse error:', parseError);
      return res.status(500).json({ error: 'AI応答のパースに失敗しました', raw: responseText });
    }

    res.json({ success: true, evaluation });
  } catch (error) {
    console.error('Evaluation error:', error);
    if (error.message && error.message.includes('PDFファイルのみ')) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'サーバーエラーが発生しました: ' + error.message });
  }
});

app.listen(PORT, () => {
  console.log(`サーバー起動中: http://localhost:${PORT}`);
});
