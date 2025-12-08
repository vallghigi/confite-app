import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, setLogLevel } from 'firebase/firestore';

// Set Firebase log level for debugging
setLogLevel('debug');

// --- CONFIG: branding colors and UI strings ---
const BRAND = {
  name: 'Confite School',
  primary: '#FF8ABF', // rosa confite
  coral: '#FFB7A2',
  vanilla: '#FDF2D5',
  calmBlue: '#708C9E',
  aqua: '#AEE3D1',
  neutral: '#F6F4F2',
  text: '#3A3A3A',
};

// Use inline SVGs for logo placeholders since external images are not available in this environment.
const LogoSVG = ({ color, size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="rounded-xl shadow-sm object-contain">
    <rect width="100" height="100" rx="15" fill={color} />
    <path d="M50 30C50 30 70 40 70 50C70 60 50 70 50 70M50 30C50 30 30 40 30 50C30 60 50 70 50 70" stroke="white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
    <text x="50" y="55" dominantBaseline="middle" textAnchor="middle" fontSize="18" fill="#fff" fontWeight="bold">CS</text>
  </svg>
);

// Questions structure: you can add/remove areas
const AREAS = [
  'Contenidos',
  'Atención al cliente',
  'Ventas',
  'Administración',
  'Producto/servicio',
  'Creatividad',
  'Comunicación escrita',
  'Estrategia',
  'Tecnología',
  'Formación y aprendizaje',
];

const TIME_OPTIONS = ['0–1 h', '1–3 h', '3–5 h', 'Más de 5 h', 'Me consume la vida'];
const FEEL_OPTIONS = ['La disfruto', 'Meh', 'La postergo', 'Me drena', 'La odio'];
const WHO_OPTIONS = ['Yo y solo yo', 'Alguien de mi equipo', 'Nadie', 'Lo hago cuando puedo', 'No sé si lo hago bien'];

const QUESTIONS = AREAS.map((area) => ({
  key: area.toLowerCase().replace(/\s+/g, '_'),
  label: area,
}));

// --- NEW AI QUESTIONS CONFIG ---
const AI_LEVEL_OPTIONS = [
  { value: 'Nula', label: 'Nula (no sé qué es o me asusta)' },
  { value: 'Básica', label: 'Básica (conozco el término)' },
  { value: 'Intermedia', label: 'Intermedia (uso ChatGPT o similar)' },
  { value: 'Avanzada', label: 'Avanzada (integro IA en flujos de trabajo)' },
  { value: 'Experta', label: 'Experta (construyo mis propias herramientas o prompts complejos)' },
];

const AI_TOOLS_OPTIONS = [
  'ChatGPT / Gemini', 
  'Midjourney / DALL-E (Imágenes)', 
  'HeyGen / ElevenLabs (Video/Voz)', 
  'Notion AI / Trello AI (Productividad)', 
  'Zapier / Make (Automatización)', 
  'Ninguna', 
  'Otra (Específica)',
];

const AI_FLOW_AWARENESS_OPTIONS = [
    { value: 'Si', label: 'Sí, sé que puedo automatizar procesos con IA.' }, 
    { value: 'Intuyo', label: 'Lo intuyo, pero no sé cómo.' }, 
    { value: 'No', label: 'No, lo veo como una herramienta de texto simple.' }
];
// ---------------------------------

// Helper to estimate hours from answer (for coarse summation)
const hoursEstimate = (option) => {
  switch (option) {
    case '0–1 h': return 0.5;
    case '1–3 h': return 2;
    case '3–5 h': return 4;
    case 'Más de 5 h': return 6;
    case 'Me consume la vida': return 10;
    default: return 0;
  }
};

// Map of key to human-readable label for summary display
const AREA_MAP = QUESTIONS.reduce((acc, q) => {
    acc[q.key] = q.label;
    return acc;
}, {});

// Custom Hook to manage Firebase setup and authentication status
const useFirebaseAuth = () => {
    const [isAuthReady, setIsAuthReady] = useState(false);
    const [db, setDb] = useState(null);
    const [auth, setAuth] = useState(null);
    const [userId, setUserId] = useState(null);

    useEffect(() => {
        let unsubscribe = () => {};
        try {
            // 1. Get mandatory global variables
            // NOTE: These global variables are for the canvas environment. 
            // For local development, replace this with direct import or .env variables.
            const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
            const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;
            
            if (Object.keys(firebaseConfig).length === 0) {
                console.warn("Firebase config not found. Submissions will only use webhook.");
                setIsAuthReady(true);
                // Fallback to anonymous ID if config is missing
                setUserId(crypto.randomUUID()); 
                return;
            }

            // 2. Initialize Firebase services
            const app = initializeApp(firebaseConfig);
            const firestore = getFirestore(app);
            const firebaseAuth = getAuth(app);

            setDb(firestore);
            setAuth(firebaseAuth);

            // 3. Handle Authentication
            unsubscribe = onAuthStateChanged(firebaseAuth, async (user) => {
                if (!user) {
                    // Sign in using custom token or anonymously
                    try {
                        if (initialAuthToken) {
                            await signInWithCustomToken(firebaseAuth, initialAuthToken);
                        } else {
                            await signInAnonymously(firebaseAuth);
                        }
                    } catch (e) {
                        console.error("Firebase sign-in failed:", e);
                    }
                }
                
                // Get the final authenticated (or anonymous) user ID, or generate a random one
                setUserId(firebaseAuth.currentUser?.uid || crypto.randomUUID());
                setIsAuthReady(true);
            });

        } catch (e) {
            console.error("Firebase Initialization Error:", e);
            setUserId(crypto.randomUUID());
            setIsAuthReady(true); // Allow the app to run without Firestore
        }

        return () => unsubscribe();
    }, []);

    return { isAuthReady, db, auth, userId };
};

export default function App() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [bizName, setBizName] = useState('');
  const [vibe, setVibe] = useState('');
  const [responses, setResponses] = useState(() => {
    const init = {};
    QUESTIONS.forEach(q => {
      init[q.key] = { who: '', time: '', feel: '' };
    });
    return init;
  });
  const [aiResponses, setAiResponses] = useState({ 
    level: '',
    tools: [], // Multi-select
    awareness: ''
  });
  const [freeText, setFreeText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  
  // Use the custom hook for Firebase integration
  const { isAuthReady, db, auth, userId } = useFirebaseAuth();

  // Webhook URL is no longer sourced from import.meta.env since we are in a different environment
  const webhookUrl = ''; // Placeholder for environment variable if needed

  const updateResponse = (key, field, value) => {
    setResponses(prev => ({ ...prev, [key]: { ...prev[key], [field]: value } }));
  };

  const updateAiResponse = (field, value) => {
    setAiResponses(prev => ({ ...prev, [field]: value }));
  };

  const toggleAiTool = (tool) => {
    setAiResponses(prev => {
        const currentTools = prev.tools;
        if (currentTools.includes(tool)) {
            return { ...prev, tools: currentTools.filter(t => t !== tool) };
        } else {
            return { ...prev, tools: [...currentTools, tool] };
        }
    });
  };

  const computeSummary = () => {
    const sums = { totalHours: 0, overloaded: [], covered: [] };
    Object.entries(responses).forEach(([k, v]) => {
      const h = hoursEstimate(v.time);
      sums.totalHours += h;
      // Check for criteria for 'overloaded': self-done or nobody/sometimes done AND consumes 3h+
      if ((v.who === 'Yo y solo yo' || v.who === 'Lo hago cuando puedo' || v.who === 'Nadie') && h >= 3) {
        sums.overloaded.push(k);
      }
      // Check for 'covered': explicitly done by someone else
      if (v.who && v.who !== 'Yo y solo yo' && v.who !== 'Nadie' && v.who !== 'Lo hago cuando puedo' && v.who !== 'No sé si lo hago bien') {
        sums.covered.push(k);
      }
    });
    return sums;
  };

  const handleSubmit = async () => {
    if (!isAuthReady) {
        setError("La aplicación aún se está iniciando. Por favor, espera un momento.");
        return;
    }
    
    setSubmitting(true);
    setError(null);
    const timestamp = new Date().toISOString();
    const summary = computeSummary();
    const payload = {
      timestamp,
      name,
      bizName,
      vibe,
      responses,
      aiResponses, // <--- ADDED AI RESPONSES
      freeText,
      summary,
      source: 'confite-school-app',
      userId: userId, // Include the current user's ID
      isAnonymous: auth ? auth.currentUser.isAnonymous : true,
    };

    try {
      // 1. Send to webhook if configured (Webhook URL needs to be provided externally)
      if (webhookUrl) {
        /* Example for webhook call:
        await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        */
      }

      // 2. Save to Firestore (using the mandatory public path)
      if (db && userId) {
        const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
        // Public path: /artifacts/{appId}/public/data/confite_submissions
        const collectionPath = `/artifacts/${appId}/public/data/confite_submissions`;
        const submissionsRef = collection(db, collectionPath);

        await addDoc(submissionsRef, payload);
      }

      setResult({ ok: true, payload: { ...payload } });
    } catch (err) {
      console.error("Submission Error:", err);
      setError('Ocurrió un error al enviar las respuestas. Por favor, inténtalo de nuevo.');
      setResult(null);
    } finally {
      setSubmitting(false);
      setStep(99);
    }
  };

  // small UI helpers
  const StepHeader = ({ title, subtitle }) => (
    <div className="mb-6">
      <div className="flex items-center gap-3">
        {/* Placeholder Logos */}
        <LogoSVG color={BRAND.primary} size={40} />
        <LogoSVG color={BRAND.coral} size={35} />
      </div>
      <h1 className="text-2xl font-semibold mt-4 text-[var(--text-color)]">{title}</h1>
      {subtitle && <p className="text-sm text-gray-600 mt-1">{subtitle}</p>}
    </div>
  );
  
  // Custom button component for reusability and style
  const Button = ({ children, style, onClick, disabled = false, isPrimary = false }) => (
    <button
      className={`px-4 py-2 rounded-full transition-all duration-200 shadow-md font-medium text-sm ${
        isPrimary ? 'text-white' : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:scale-[1.02] active:scale-[0.98] focus:ring-2 focus:ring-pink-300'}`}
      style={isPrimary ? { backgroundColor: style || BRAND.primary } : {}}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );

  // Component to display the summary in a human-readable list
  const SummaryList = ({ summary }) => {
    const { totalHours, overloaded, covered } = summary;

    const mapKeysToLabels = (keys) => keys.map(key => AREA_MAP[key] || key);

    return (
        <div className="space-y-4 text-left p-4 bg-pink-50 rounded-xl border border-pink-100 shadow-inner">
            <h3 className="text-lg font-bold text-pink-700 mb-3">Tu Radiografía en Números Rápidos:</h3>
            
            <p className="text-base font-semibold text-gray-800">
                ⌛ Total de Horas Estimadas por Semana (en promedio): 
                <span className="font-extrabold text-pink-600 ml-2">{totalHours} h</span>
            </p>

            {overloaded.length > 0 && (
                <div>
                    <h4 className="font-semibold text-red-500 mb-1 mt-3">🔥 Áreas Sobrecargadas / Riesgo de Burnout:</h4>
                    <ul className="list-disc list-inside ml-4 text-sm text-gray-700 space-y-1">
                        {mapKeysToLabels(overloaded).map((label, index) => (
                            <li key={index} className="text-red-700 font-medium">{label}</li>
                        ))}
                    </ul>
                    <p className="text-xs text-gray-500 mt-2 italic">Tareas que consumen mucho tiempo y que haces sola o postergas.</p>
                </div>
            )}
            
            {covered.length > 0 && (
                <div>
                    <h4 className="font-semibold text-green-600 mb-1 mt-3">✅ Áreas con Soporte / Delegadas:</h4>
                    <ul className="list-disc list-inside ml-4 text-sm text-gray-700 space-y-1">
                        {mapKeysToLabels(covered).map((label, index) => (
                            <li key={index} className="text-green-700 font-medium">{label}</li>
                        ))}
                    </ul>
                    <p className="text-xs text-gray-500 mt-2 italic">Tareas que realiza alguien más en tu equipo.</p>
                </div>
            )}

            {overloaded.length === 0 && covered.length === 0 && totalHours > 0 && (
                <p className="text-sm text-gray-500">Parece que manejás bien tus tareas, ¡felicitaciones! Analizaremos el detalle de cada área.</p>
            )}
        </div>
    );
  };


  return (
    <div 
      className="min-h-screen flex items-center justify-center p-4 sm:p-6 font-sans" 
      style={{ 
        background: `linear-gradient(135deg, ${BRAND.neutral} 0%, ${BRAND.vanilla} 100%)`, 
        '--primary-color': BRAND.primary,
        '--text-color': BRAND.text
      }}>
      <div className="max-w-3xl w-full bg-white rounded-3xl shadow-xl p-6 sm:p-10" style={{ border: `3px solid ${BRAND.vanilla}` }}>
        
        <div className="flex justify-end text-xs text-gray-400 mb-2">
            User ID: {userId || 'Autenticando...'}
        </div>

        {step === 0 && (
          <div>
            <StepHeader title={`Hola, emprendedora — Bienvenida a ${BRAND.name}`} subtitle="Vamos a hacer tu Radiografía Emprendedora. Nada de juicio, solo claridad." />
            
            <div className="p-3 mb-4 rounded-xl text-sm bg-aqua/10 border border-aqua text-gray-700" style={{'--aqua': BRAND.aqua}}>
                👀 <span className="font-bold">Un dato</span>: Esta aplicación fue creada usando <span className="font-bold">Inteligencia Artificial</span> y sin escribir una sola línea de código tradicional. Queremos que descubras cómo la IA puede ayudarte a ti también.
            </div>

            <div className="grid gap-4">
              <input className="p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-pink-300 transition-all" placeholder="Tu nombre" value={name} onChange={e => setName(e.target.value)} />
              <input className="p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-pink-300 transition-all" placeholder="Nombre de tu emprendimiento" value={bizName} onChange={e => setBizName(e.target.value)} />
              <input className="p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-pink-300 transition-all" placeholder="Una palabra: cómo te sentís hoy (ej: saturada, motivada)" value={vibe} onChange={e => setVibe(e.target.value)} />
              <div className="flex gap-3 mt-4">
                <Button isPrimary style={BRAND.coral} onClick={() => setStep(1)} disabled={!name || !bizName}>Empezar</Button>
                <Button onClick={() => { setName(''); setBizName(''); setVibe(''); }}>Borrar</Button>
              </div>
            </div>
          </div>
        )}

        {step >= 1 && step <= QUESTIONS.length && (
          <div className="space-y-6">
            <StepHeader title={`Área ${step}/${QUESTIONS.length + 2}: ${QUESTIONS[step - 1].label}`} subtitle="Contanos quién la hace, cuánto tiempo lleva y cómo te hace sentir." />
            <div className="space-y-8">
              
              {/* WHO */}
              <div>
                <label className="block text-base font-semibold text-gray-800 mb-3">¿Quién hace esto hoy?</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {WHO_OPTIONS.map(opt => (
                    <button 
                      key={opt} 
                      className={`p-3 rounded-xl text-left border transition-all text-sm ${responses[QUESTIONS[step - 1].key].who === opt ? 'ring-2 ring-offset-1 ring-pink-400 bg-pink-50 shadow-inner' : 'border-gray-200 hover:bg-gray-50'}`}
                      style={{ borderColor: BRAND.vanilla }} 
                      onClick={() => updateResponse(QUESTIONS[step - 1].key, 'who', opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* TIME */}
              <div>
                <label className="block text-base font-semibold text-gray-800 mb-3">¿Cuánto tiempo te lleva por semana?</label>
                <div className="flex flex-wrap gap-2">
                  {TIME_OPTIONS.map(opt => (
                    <button 
                      key={opt} 
                      className={`px-4 py-2 rounded-full border transition-all text-sm ${responses[QUESTIONS[step - 1].key].time === opt ? 'text-white shadow-md font-bold' : 'border-gray-300 bg-white text-gray-700 hover:bg-pink-50'}`}
                      style={{ 
                        borderColor: BRAND.coral, 
                        background: responses[QUESTIONS[step - 1].key].time === opt ? BRAND.coral : 'transparent' 
                      }} 
                      onClick={() => updateResponse(QUESTIONS[step - 1].key, 'time', opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* FEEL */}
              <div>
                <label className="block text-base font-semibold text-gray-800 mb-3">¿Cómo te hace sentir esta tarea?</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {FEEL_OPTIONS.map(opt => (
                    <button 
                      key={opt} 
                      className={`p-3 rounded-xl text-left border transition-all text-sm ${responses[QUESTIONS[step - 1].key].feel === opt ? 'ring-2 ring-offset-1 ring-pink-400 bg-pink-50 shadow-inner' : 'border-gray-200 hover:bg-gray-50'}`} 
                      style={{ borderColor: BRAND.vanilla }} 
                      onClick={() => updateResponse(QUESTIONS[step - 1].key, 'feel', opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-between mt-8 pt-4 border-t border-gray-100">
              <Button onClick={() => setStep(s => Math.max(0, s - 1))} disabled={step === 1}>Volver</Button>
              <Button 
                isPrimary 
                style={BRAND.primary} 
                onClick={() => setStep(s => s + 1)} 
                disabled={!responses[QUESTIONS[step - 1].key].who || !responses[QUESTIONS[step - 1].key].time || !responses[QUESTIONS[step - 1].key].feel}
              >
                Siguiente
              </Button>
            </div>
          </div>
        )}

        {/* NEW STEP: AI Questions (Step N + 1) */}
        {step === QUESTIONS.length + 1 && (
          <div className="space-y-6">
            <StepHeader title={`Área ${QUESTIONS.length + 1}/${QUESTIONS.length + 2}: Tu relación con la IA`} subtitle="Necesitamos saber qué tan cómoda estás con la IA para darte herramientas útiles." />
            
            {/* AI Knowledge Level */}
            <div>
              <label className="block text-base font-semibold text-gray-800 mb-3">1. ¿Cuál es tu nivel de conocimiento/aplicación de la IA hoy?</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {AI_LEVEL_OPTIONS.map(opt => (
                  <button 
                    key={opt.value} 
                    className={`p-3 rounded-xl text-left border transition-all text-sm ${aiResponses.level === opt.value ? 'ring-2 ring-offset-1 ring-pink-400 bg-pink-50 shadow-inner' : 'border-gray-200 hover:bg-gray-50'}`}
                    onClick={() => updateAiResponse('level', opt.value)}
                  >
                    <span className="font-semibold block">{opt.value}</span>
                    <span className="text-gray-600">{opt.label.split('(')[1] ? '(' + opt.label.split('(')[1] : ''}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* AI Tools Used (Multi-select) */}
            <div>
              <label className="block text-base font-semibold text-gray-800 mb-3">2. ¿Qué herramientas de IA conocés o aplicás actualmente? (Selección Múltiple)</label>
              <div className="flex flex-wrap gap-2">
                {AI_TOOLS_OPTIONS.map(opt => {
                  const isSelected = aiResponses.tools.includes(opt);
                  return (
                    <button 
                      key={opt} 
                      className={`px-4 py-2 rounded-full border transition-all text-sm ${isSelected ? 'text-white shadow-md font-bold' : 'border-gray-300 bg-white text-gray-700 hover:bg-pink-50'}`}
                      style={{ 
                        borderColor: BRAND.aqua, 
                        background: isSelected ? BRAND.aqua : 'transparent' 
                      }} 
                      onClick={() => toggleAiTool(opt)}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Workflow Awareness */}
            <div>
              <label className="block text-base font-semibold text-gray-800 mb-3">3. ¿Sabés que podés crear flujos de trabajo completos y automatizados con IA?</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {AI_FLOW_AWARENESS_OPTIONS.map(opt => (
                  <button 
                    key={opt.value} 
                    className={`p-3 rounded-xl text-left border transition-all text-sm ${aiResponses.awareness === opt.value ? 'ring-2 ring-offset-1 ring-pink-400 bg-pink-50 shadow-inner' : 'border-gray-200 hover:bg-gray-50'}`}
                    onClick={() => updateAiResponse('awareness', opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-between mt-8 pt-4 border-t border-gray-100">
              <Button onClick={() => setStep(QUESTIONS.length)}>Volver</Button>
              <Button 
                isPrimary 
                style={BRAND.coral} 
                onClick={() => setStep(s => s + 1)}
                disabled={!aiResponses.level || !aiResponses.awareness || aiResponses.tools.length === 0}
              >
                Siguiente
              </Button>
            </div>
          </div>
        )}


        {/* ADJUSTED STEP: Free Text (Step N + 2) */}
        {step === QUESTIONS.length + 2 && (
          <div>
            <StepHeader title={`Área ${QUESTIONS.length + 2}/${QUESTIONS.length + 2}: Profundicemos`} subtitle="Contanos en tus palabras qué te frustra más o qué te gustaría resolver ya." />
            <textarea 
              className="w-full p-4 rounded-xl border border-gray-200 h-40 focus:ring-2 focus:ring-pink-300 transition-all" 
              value={freeText} 
              onChange={e => setFreeText(e.target.value)} 
              placeholder="Ej: Me frustra la creación constante de contenido. Necesito delegar las ventas..." 
            />
            <div className="flex justify-between gap-3 mt-4">
              <Button onClick={() => setStep(s => s - 1)}>Volver</Button>
              <Button isPrimary style={BRAND.primary} onClick={handleSubmit} disabled={submitting}>
                {submitting ? 'Enviando...' : 'Enviar mis respuestas'}
              </Button>
            </div>
            {error && <p className="mt-3 text-sm text-red-500 text-center p-3 rounded-xl bg-red-50">{error}</p>}
          </div>
        )}

        {step === 99 && result && (
          <div className="text-center py-8">
            <h2 className="text-3xl font-extrabold text-pink-600">¡Gracias, {name || 'emprendedora'}! 💖</h2>
            <p className="mt-3 text-lg text-gray-700">Tu radiografía quedó guardada. Te contactaremos pronto con un resumen personalizado.</p>
            
            <div className="mt-6 border-t pt-4">
              <h3 className="text-md font-bold text-gray-600 mb-4">Resumen de Carga:</h3>
              {/* Display the human-readable summary list */}
              <SummaryList summary={result.payload.summary} />
            </div>
            {/* Display AI Summary */}
            <div className="mt-6 p-4 bg-aqua/10 rounded-xl border border-aqua shadow-inner text-left">
                <h4 className="font-semibold text-calmBlue mb-2">Tu Perfil de IA:</h4>
                <p className="text-sm text-gray-700">
                    <span className="font-medium">Nivel:</span> {result.payload.aiResponses.level} <br/>
                    <span className="font-medium">Herramientas:</span> {result.payload.aiResponses.tools.join(', ')} <br/>
                    <span className="font-medium">Conciencia de Flujo:</span> {AI_FLOW_AWARENESS_OPTIONS.find(o => o.value === result.payload.aiResponses.awareness)?.label}
                </p>
            </div>


            <div className="mt-6 flex justify-center gap-3">
              <Button isPrimary style={BRAND.aqua} onClick={(e) => { e.preventDefault(); window.location.reload(); }}>Hacer otra Radiografía</Button>
            </div>
          </div>
        )}

        <div className="mt-6 text-xs text-gray-400 text-center border-t pt-3">
          Confite School · {new Date().getFullYear()} · App demo. {db ? `Guardado en Firestore (AppID: ${typeof __app_id !== 'undefined' ? __app_id : 'default'})` : 'Sin conexión a Firebase.'}
        </div>
      </div>
    </div>
  );
}