import Head from 'next/head';
import { useState, useRef, useEffect, useCallback } from 'react';

const MAX_SEC = 600;

async function callClaude(messages, systemPrompt) {
  const res = await fetch('/api/claude', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, systemPrompt }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'API error');
  return data.result;
}

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

const getDocs = () => { try { return JSON.parse(localStorage.getItem('tai_docs') || '[]'); } catch { return []; } };
const saveDocs = (d) => localStorage.setItem('tai_docs', JSON.stringify(d));

// ─── strings ──────────────────────────────────────────────────────────────────
const T = {
  bm: {
    tabs: ['Rakam', 'Dokumen', 'Chat'],
    tabIcons: ['🎙️', '📄', '💬'],
    recTitle: 'Rakam Latihan',
    recHint: 'Cakap seperti biasa. Limit 10 minit.',
    start: 'Mula Rakam',
    stop: 'Henti',
    recLive: 'Sedang merakam',
    transcript: 'Transkrip',
    genTitle: 'Jana Dokumen',
    sessionName: 'Nama Sesi',
    namePh: 'cth: Cara Buat Purchase Order',
    docType: 'Jenis Dokumen',
    types: [
      { v: 'user_guide', l: '📘 Panduan Pengguna' },
      { v: 'faq', l: '❓ FAQ' },
      { v: 'sop', l: '📋 SOP' },
      { v: 'summary', l: '📝 Ringkasan' },
    ],
    generate: 'Jana dengan AI ✨',
    generating: 'AI sedang memproses…',
    done: 'Dokumen berjaya dijana! 🎉',
    noDocs: 'Belum ada dokumen.\nPergi tab Rakam untuk mulakan.',
    chatSrc: 'Sumber Pengetahuan',
    allDocs: '📚 Semua Dokumen',
    chatHint: 'Tanya soalan tentang latihan anda…',
    chatPh: 'Taip soalan…',
    send: 'Hantar',
    thinking: 'Sedang berfikir…',
    copy: 'Salin',
    copied: 'Disalin!',
    back: '← Balik',
    del: 'Padam',
    timeLeft: 'berbaki',
    errSpeech: 'Guna Google Chrome untuk rakaman suara.',
    errTitle: 'Masukkan nama sesi dahulu.',
    errScript: 'Tiada transkrip. Rakam dahulu.',
    errApi: 'Ralat. Cuba lagi.',
    installBanner: 'Install TrainingAI di homescreen anda!',
    installBtn: 'Install',
    later: 'Nanti',
  },
  en: {
    tabs: ['Record', 'Docs', 'Chat'],
    tabIcons: ['🎙️', '📄', '💬'],
    recTitle: 'Record Training',
    recHint: 'Speak naturally. 10 minute limit.',
    start: 'Start Recording',
    stop: 'Stop',
    recLive: 'Recording',
    transcript: 'Transcript',
    genTitle: 'Generate Document',
    sessionName: 'Session Name',
    namePh: 'e.g. How to Create a Purchase Order',
    docType: 'Document Type',
    types: [
      { v: 'user_guide', l: '📘 User Guide' },
      { v: 'faq', l: '❓ FAQ' },
      { v: 'sop', l: '📋 SOP' },
      { v: 'summary', l: '📝 Summary' },
    ],
    generate: 'Generate with AI ✨',
    generating: 'AI is processing…',
    done: 'Document generated! 🎉',
    noDocs: 'No documents yet.\nGo to Record tab to get started.',
    chatSrc: 'Knowledge Source',
    allDocs: '📚 All Documents',
    chatHint: 'Ask questions about your training…',
    chatPh: 'Type a question…',
    send: 'Send',
    thinking: 'Thinking…',
    copy: 'Copy',
    copied: 'Copied!',
    back: '← Back',
    del: 'Delete',
    timeLeft: 'left',
    errSpeech: 'Use Google Chrome for voice recording.',
    errTitle: 'Please enter a session name.',
    errScript: 'No transcript. Please record first.',
    errApi: 'Error. Please try again.',
    installBanner: 'Install TrainingAI on your homescreen!',
    installBtn: 'Install',
    later: 'Later',
  },
};

// ─── UI atoms ─────────────────────────────────────────────────────────────────
function Btn({ children, onClick, color = '#4f8ef7', outline, disabled, full, sm, style }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        width: full ? '100%' : 'auto',
        background: outline ? 'transparent' : disabled ? '#252a3a' : color,
        border: outline ? `1.5px solid ${color}` : 'none',
        color: outline ? color : disabled ? '#6b7490' : '#fff',
        borderRadius: 14, padding: sm ? '10px 18px' : '14px 24px',
        fontSize: sm ? 14 : 15, fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? .7 : 1, transition: 'opacity .15s, transform .1s',
        WebkitTapHighlightColor: 'transparent',
        ...style,
      }}
    >
      {children}
    </button>
  );
}

function Card({ children, style, onClick }) {
  return (
    <div onClick={onClick} style={{
      background: '#1a1e2a', border: '1px solid #252a3a', borderRadius: 18,
      padding: 18, marginBottom: 14, animation: 'fadeUp .25s ease',
      cursor: onClick ? 'pointer' : 'default', ...style,
    }}>
      {children}
    </div>
  );
}

function Toast({ msg, color = '#34d399' }) {
  return (
    <div style={{
      position: 'fixed', bottom: 90, left: '50%', transform: 'translateX(-50%)',
      background: color, color: '#fff', borderRadius: 12, padding: '10px 20px',
      fontSize: 14, fontWeight: 600, zIndex: 999, whiteSpace: 'nowrap', animation: 'fadeUp .2s ease',
    }}>
      {msg}
    </div>
  );
}

const inputStyle = {
  width: '100%', background: '#13161f', border: '1px solid #252a3a',
  color: '#e2e8f4', borderRadius: 12, padding: '13px 16px',
  fontSize: 16, outline: 'none',
};
const labelStyle = { display: 'block', fontSize: 11, color: '#6b7490', fontWeight: 700, letterSpacing: .8, textTransform: 'uppercase', marginBottom: 7 };

// ═════════════════════════════════════════════════════════════════════════════
export default function Home() {
  const [tab, setTab] = useState(0);
  const [lang, setLang] = useState('bm');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showBanner, setShowBanner] = useState(false);
  const t = T[lang];

  useEffect(() => {
    const handler = (e) => { e.preventDefault(); setInstallPrompt(e); setShowBanner(true); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  function installApp() {
    installPrompt?.prompt();
    installPrompt?.userChoice.then(() => setShowBanner(false));
  }

  return (
    <>
      <Head>
        <title>TrainingAI</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#4f8ef7" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="TrainingAI" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </Head>

      <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden' }}>

        {/* Install banner */}
        {showBanner && (
          <div style={{ background: '#1a2d5a', borderBottom: '1px solid #4f8ef7', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            <span style={{ flex: 1, fontSize: 13, color: '#e2e8f4' }}>{t.installBanner}</span>
            <Btn onClick={installApp} sm style={{ padding: '8px 16px', borderRadius: 10 }}>{t.installBtn}</Btn>
            <button onClick={() => setShowBanner(false)} style={{ background: 'none', border: 'none', color: '#6b7490', fontSize: 20, cursor: 'pointer' }}>×</button>
          </div>
        )}

        {/* Header */}
        <header style={{
          background: '#13161f', borderBottom: '1px solid #252a3a',
          padding: '0 16px', height: 56, display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <span style={{ fontSize: 22 }}>🧠</span>
            <span style={{ fontWeight: 800, fontSize: 17 }}>TrainingAI</span>
            <span style={{ background: '#1a2d5a', color: '#4f8ef7', fontSize: 10, padding: '2px 8px', borderRadius: 99, fontWeight: 700 }}>BETA</span>
          </div>
          <button onClick={() => setLang(l => l === 'bm' ? 'en' : 'bm')} style={{
            background: '#1a2d5a', border: '1px solid #4f8ef7', color: '#4f8ef7',
            borderRadius: 10, padding: '6px 13px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
          }}>
            {lang === 'bm' ? '🇬🇧 EN' : '🇲🇾 BM'}
          </button>
        </header>

        {/* Content */}
        <main style={{ flex: 1, overflowY: 'auto', padding: '16px 14px', WebkitOverflowScrolling: 'touch' }}>
          {tab === 0 && <RecordTab t={t} lang={lang} />}
          {tab === 1 && <DocsTab t={t} />}
          {tab === 2 && <ChatTab t={t} lang={lang} />}
        </main>

        {/* Bottom nav */}
        <nav style={{
          background: '#13161f', borderTop: '1px solid #252a3a',
          display: 'flex', flexShrink: 0,
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}>
          {t.tabs.map((label, i) => (
            <button key={i} onClick={() => setTab(i)} style={{
              flex: 1, padding: '12px 0 10px', background: 'none', border: 'none',
              color: tab === i ? '#4f8ef7' : '#6b7490', cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
              borderTop: tab === i ? '2px solid #4f8ef7' : '2px solid transparent',
            }}>
              <span style={{ fontSize: 20 }}>{t.tabIcons[i]}</span>
              <span style={{ fontSize: 11, fontWeight: 600 }}>{label}</span>
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// RECORD TAB
// ═════════════════════════════════════════════════════════════════════════════
function RecordTab({ t, lang }) {
  const [phase, setPhase] = useState('idle');
  const [elapsed, setElapsed] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [title, setTitle] = useState('');
  const [docType, setDocType] = useState('user_guide');
  const [generatedDoc, setGeneratedDoc] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const recogRef = useRef(null);
  const timerRef = useRef(null);
  const liveRef = useRef('');

  const showToast = (msg, color) => { setToast({ msg, color }); setTimeout(() => setToast(''), 2200); };

  function startRec() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setError(t.errSpeech); return; }
    setError(''); setTranscript(''); liveRef.current = ''; setElapsed(0); setGeneratedDoc('');

    const r = new SR();
    r.continuous = true; r.interimResults = true;
    r.lang = lang === 'bm' ? 'ms-MY' : 'en-US';
    recogRef.current = r;
    r.onresult = (e) => {
      let s = '';
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript + ' ';
      liveRef.current = s.trim(); setTranscript(s.trim());
    };
    r.onerror = (e) => setError(e.error);
    r.start(); setPhase('recording');

    timerRef.current = setInterval(() => {
      setElapsed(p => { if (p + 1 >= MAX_SEC) { stopRec(); return MAX_SEC; } return p + 1; });
    }, 1000);
  }

  function stopRec() {
    recogRef.current?.stop();
    clearInterval(timerRef.current);
    setPhase('idle');
  }

  async function generate() {
    const text = liveRef.current || transcript;
    if (!text) { setError(t.errScript); return; }
    if (!title.trim()) { setError(t.errTitle); return; }
    setPhase('processing'); setError('');

    const sys = lang === 'bm'
      ? 'Anda pembantu AI profesional. Jana dokumen latihan dalam Bahasa Melayu yang terperinci. Gunakan format Markdown.'
      : 'You are a professional AI assistant. Generate detailed training documents in English. Use Markdown format.';

    const prompts = {
      user_guide: lang === 'bm' ? `Jana Panduan Pengguna lengkap daripada transkrip ini. Sertakan Pengenalan, Keperluan, Langkah-langkah terperinci, Tips dan FAQ.\n\n${text}` : `Generate a complete User Guide from this transcript. Include Introduction, Requirements, Detailed steps, Tips and FAQ.\n\n${text}`,
      faq: lang === 'bm' ? `Jana FAQ komprehensif (minimum 8 soalan & jawapan) daripada transkrip ini.\n\n${text}` : `Generate a comprehensive FAQ (minimum 8 Q&A) from this transcript.\n\n${text}`,
      sop: lang === 'bm' ? `Jana SOP terperinci daripada transkrip ini. Sertakan Tujuan, Skop, Tanggungjawab dan Prosedur bernombor.\n\n${text}` : `Generate a detailed SOP from this transcript. Include Purpose, Scope, Responsibilities and numbered Procedures.\n\n${text}`,
      summary: lang === 'bm' ? `Jana ringkasan eksekutif padat daripada transkrip ini.\n\n${text}` : `Generate a concise executive summary from this transcript.\n\n${text}`,
    };

    try {
      const result = await callClaude([{ role: 'user', content: prompts[docType] }], sys);
      setGeneratedDoc(result);
      const doc = { id: Date.now(), title, type: docType, transcript: text, document: result, lang, date: new Date().toLocaleDateString(lang === 'bm' ? 'ms-MY' : 'en-MY') };
      saveDocs([doc, ...getDocs()]);
      setPhase('done');
      showToast(t.done, '#34d399');
    } catch {
      setError(t.errApi); setPhase('idle');
    }
  }

  function copyDoc() {
    navigator.clipboard.writeText(generatedDoc);
    showToast(t.copied, '#4f8ef7');
  }

  const pct = elapsed / MAX_SEC;
  const R = 52, C2 = 2 * Math.PI * R;

  return (
    <div>
      {toast && <Toast msg={toast.msg} color={toast.color} />}

      {/* Circle recorder */}
      <Card style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 4 }}>{t.recTitle}</div>
        <div style={{ fontSize: 13, color: '#6b7490', marginBottom: 20 }}>{t.recHint}</div>

        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
          <div style={{ position: 'relative' }}>
            <svg width={124} height={124}>
              <circle cx={62} cy={62} r={R} fill="none" stroke="#252a3a" strokeWidth={7} />
              <circle cx={62} cy={62} r={R} fill="none"
                stroke={phase === 'recording' ? '#f87171' : '#4f8ef7'}
                strokeWidth={7} strokeDasharray={C2}
                strokeDashoffset={C2 * (1 - pct)}
                strokeLinecap="round" transform="rotate(-90 62 62)"
                style={{ transition: 'stroke-dashoffset .6s ease' }} />
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ fontSize: 24, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: phase === 'recording' ? '#f87171' : '#e2e8f4' }}>
                {fmt(elapsed)}
              </div>
              <div style={{ fontSize: 10, color: '#6b7490' }}>/ {fmt(MAX_SEC)}</div>
            </div>
          </div>
        </div>

        {phase === 'recording' && (
          <div style={{ color: '#f87171', fontSize: 13, marginBottom: 16, animation: 'pulse 1.2s infinite', fontWeight: 600 }}>
            ● {t.recLive} · {fmt(MAX_SEC - elapsed)} {t.timeLeft}
          </div>
        )}

        {phase !== 'recording' && phase !== 'processing' && (
          <Btn onClick={startRec} full>🎙️ {t.start}</Btn>
        )}
        {phase === 'recording' && (
          <Btn onClick={stopRec} color="#f87171" full>⏹ {t.stop}</Btn>
        )}
      </Card>

      {/* Transcript */}
      {transcript && (
        <Card>
          <label style={labelStyle}>{t.transcript}</label>
          <div style={{ background: '#13161f', borderRadius: 10, padding: 12, fontSize: 14, lineHeight: 1.8, maxHeight: 160, overflowY: 'auto', color: '#e2e8f4' }}>
            {transcript}
          </div>
        </Card>
      )}

      {/* Generate */}
      {transcript && phase !== 'recording' && phase !== 'processing' && (
        <Card>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>{t.genTitle}</div>
          <label style={labelStyle}>{t.sessionName}</label>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder={t.namePh} style={{ ...inputStyle, marginBottom: 14 }} />
          <label style={labelStyle}>{t.docType}</label>
          <select value={docType} onChange={e => setDocType(e.target.value)} style={{ ...inputStyle, marginBottom: 16 }}>
            {t.types.map(d => <option key={d.v} value={d.v}>{d.l}</option>)}
          </select>
          {error && <div style={{ background: '#f8717118', border: '1px solid #f8717144', color: '#f87171', borderRadius: 10, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>⚠️ {error}</div>}
          <Btn onClick={generate} disabled={!title.trim()} full>{t.generate}</Btn>
        </Card>
      )}

      {phase === 'processing' && (
        <Card style={{ textAlign: 'center', padding: 24 }}>
          <div style={{ fontSize: 28, marginBottom: 8, animation: 'spin 1s linear infinite', display: 'inline-block' }}>⚙️</div>
          <div style={{ color: '#fbbf24', fontWeight: 600 }}>{t.generating}</div>
        </Card>
      )}

      {generatedDoc && (
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ color: '#34d399', fontWeight: 700, fontSize: 14 }}>✅ {t.done}</span>
            <Btn onClick={copyDoc} sm outline color="#4f8ef7" style={{ borderRadius: 10, padding: '8px 14px' }}>{t.copy}</Btn>
          </div>
          <pre style={{ background: '#13161f', borderRadius: 10, padding: 14, fontSize: 13, lineHeight: 1.8, whiteSpace: 'pre-wrap', overflowY: 'auto', maxHeight: 360, color: '#e2e8f4' }}>
            {generatedDoc}
          </pre>
        </Card>
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// DOCS TAB
// ═════════════════════════════════════════════════════════════════════════════
function DocsTab({ t }) {
  const [docs, setDocs] = useState([]);
  const [sel, setSel] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => setDocs(getDocs()), []);

  const showToast = (msg, color) => { setToast({ msg, color }); setTimeout(() => setToast(''), 2200); };

  function del(id, e) {
    e.stopPropagation();
    const updated = docs.filter(d => d.id !== id);
    setDocs(updated); saveDocs(updated);
    if (sel?.id === id) setSel(null);
  }

  function copy() {
    navigator.clipboard.writeText(sel.document);
    showToast(t.copied, '#4f8ef7');
  }

  const ICON = { user_guide: '📘', faq: '❓', sop: '📋', summary: '📝' };

  if (docs.length === 0) return (
    <Card style={{ textAlign: 'center', padding: '50px 20px' }}>
      <div style={{ fontSize: 44, marginBottom: 12 }}>📭</div>
      <div style={{ color: '#6b7490', fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-line' }}>{t.noDocs}</div>
    </Card>
  );

  if (sel) return (
    <div>
      {toast && <Toast msg={toast.msg} color={toast.color} />}
      <button onClick={() => setSel(null)} style={{ background: 'none', border: 'none', color: '#4f8ef7', fontSize: 15, fontWeight: 700, cursor: 'pointer', padding: '4px 0', marginBottom: 14 }}>{t.back}</button>
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 24 }}>{ICON[sel.type]}</div>
            <div style={{ fontWeight: 800, fontSize: 17, marginTop: 4 }}>{sel.title}</div>
            <div style={{ fontSize: 12, color: '#6b7490', marginTop: 2 }}>{sel.date} · {sel.type.replace('_', ' ').toUpperCase()}</div>
          </div>
          <Btn onClick={copy} sm outline color="#4f8ef7" style={{ borderRadius: 10, padding: '8px 14px' }}>{t.copy}</Btn>
        </div>
        <label style={labelStyle}>{t.transcript}</label>
        <div style={{ background: '#13161f', borderRadius: 10, padding: 12, fontSize: 13, color: '#e2e8f4', maxHeight: 120, overflowY: 'auto', marginBottom: 14 }}>{sel.transcript}</div>
        <label style={labelStyle}>Dokumen</label>
        <pre style={{ background: '#13161f', borderRadius: 10, padding: 14, fontSize: 13, lineHeight: 1.8, whiteSpace: 'pre-wrap', overflowY: 'auto', maxHeight: 400, color: '#e2e8f4' }}>{sel.document}</pre>
      </Card>
    </div>
  );

  return (
    <div>
      {docs.map(doc => (
        <Card key={doc.id} onClick={() => setSel(doc)} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ fontSize: 32, flexShrink: 0 }}>{ICON[doc.type] || '📄'}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.title}</div>
            <div style={{ fontSize: 12, color: '#6b7490', marginTop: 3 }}>{doc.date} · {doc.type.replace('_', ' ').toUpperCase()}</div>
          </div>
          <button onClick={e => del(doc.id, e)} style={{ background: 'none', border: 'none', color: '#6b7490', fontSize: 22, cursor: 'pointer', flexShrink: 0, padding: 4 }}>🗑</button>
        </Card>
      ))}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// CHAT TAB
// ═════════════════════════════════════════════════════════════════════════════
function ChatTab({ t, lang }) {
  const [docs, setDocs] = useState([]);
  const [srcId, setSrcId] = useState('all');
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => setDocs(getDocs()), []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, loading]);

  function buildCtx() {
    const rel = srcId === 'all' ? docs : docs.filter(d => String(d.id) === srcId);
    if (!rel.length) return lang === 'bm' ? 'Tiada dokumen.' : 'No documents.';
    return rel.map(d => `## ${d.title}\n${d.transcript}\n${d.document}`).join('\n\n---\n\n');
  }

  async function send() {
    if (!input.trim() || loading) return;
    const userMsg = { role: 'user', content: input.trim() };
    const next = [...msgs, userMsg];
    setMsgs(next); setInput(''); setLoading(true);
    inputRef.current?.blur();

    const sys = lang === 'bm'
      ? `Anda pembantu latihan pintar. Bahan latihan:\n\n${buildCtx()}\n\nJawab dalam Bahasa Melayu berdasarkan bahan ini sahaja. Jika tiada maklumat, nyatakan dengan sopan.`
      : `You are a smart training assistant. Training materials:\n\n${buildCtx()}\n\nAnswer in English based only on these materials. If no info, politely state so.`;

    try {
      const reply = await callClaude(next, sys);
      setMsgs([...next, { role: 'assistant', content: reply }]);
    } catch {
      setMsgs([...next, { role: 'assistant', content: '⚠️ ' + t.errApi }]);
    }
    setLoading(false);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      {toast && <Toast msg={toast.msg} color={toast.color} />}

      {/* Source selector */}
      <Card style={{ marginBottom: 10 }}>
        <label style={labelStyle}>{t.chatSrc}</label>
        <select value={srcId} onChange={e => setSrcId(e.target.value)} style={inputStyle}>
          <option value="all">{t.allDocs}</option>
          {docs.map(d => <option key={d.id} value={String(d.id)}>{d.title}</option>)}
        </select>
      </Card>

      {/* Messages */}
      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: 10 }}>
        <div style={{ height: 360, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10, WebkitOverflowScrolling: 'touch' }}>
          {msgs.length === 0 && (
            <div style={{ textAlign: 'center', color: '#6b7490', paddingTop: 60, fontSize: 14, lineHeight: 1.8 }}>
              💬<br />{t.chatHint}
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
              <div style={{
                maxWidth: '85%', padding: '11px 15px',
                borderRadius: m.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                background: m.role === 'user' ? '#4f8ef7' : '#13161f',
                color: '#e2e8f4', fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap',
              }}>
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div style={{ display: 'flex' }}>
              <div style={{ background: '#13161f', borderRadius: '18px 18px 18px 4px', padding: '11px 15px', color: '#6b7490', fontSize: 14, animation: 'pulse 1s infinite' }}>
                ⏳ {t.thinking}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div style={{ borderTop: '1px solid #252a3a', padding: '10px 12px', display: 'flex', gap: 8, background: '#1a1e2a' }}>
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
            placeholder={t.chatPh}
            style={{ ...inputStyle, flex: 1, padding: '11px 14px' }}
          />
          <button onClick={send} disabled={loading || !input.trim()} style={{
            background: loading || !input.trim() ? '#252a3a' : '#4f8ef7',
            border: 'none', color: '#fff', borderRadius: 12, padding: '0 16px',
            cursor: loading || !input.trim() ? 'not-allowed' : 'pointer', fontSize: 18,
            flexShrink: 0,
          }}>
            ➤
          </button>
        </div>
      </Card>
    </div>
  );
}
