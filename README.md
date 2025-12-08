Confite School Radiografía EmprendedoraEsta es una aplicación tipo encuesta o "Radiografía" construida con React, utilizando Tailwind CSS para estilos y Firebase para autenticación y almacenamiento de datos (Firestore). La aplicación está diseñada para ayudar a las emprendedoras a evaluar su carga de trabajo en diferentes áreas de negocio.Estructura del ProyectoEl proyecto sigue una estructura típica de Create React App (CRA)..
├── public/
│   ├── index.html       # Archivo HTML principal.
├── src/
│   ├── App.jsx          # Componente principal de la aplicación.
├── package.json         # Dependencias y scripts.
└── README.md
Configuración y Ejecución LocalPrerrequisitosAsegúrate de tener instalado Node.js (versión 14 o superior) y npm o yarn.1. Instalación de DependenciasClona el repositorio y navega a la carpeta del proyecto. Luego, instala las dependencias:npm install
# o
yarn install
2. Configuración de FirebaseDado que esta aplicación se basa en variables de entorno provistas por un entorno de canvas (__firebase_config, __initial_auth_token, __app_id), para que funcione localmente, deberás configurar tu propio proyecto de Firebase y reemplazar las llamadas a las variables globales.Pasos Sugeridos para Uso Local:Crea un archivo .env en la raíz del proyecto.Añade tu configuración de Firebase:REACT_APP_FIREBASE_API_KEY="AIzaSy..."
REACT_APP_FIREBASE_AUTH_DOMAIN="tu-app.firebaseapp.com"
# ... otras claves de configuración
Modifica el archivo src/App.jsx para cargar la configuración desde process.env en lugar de las variables globales (__firebase_config, etc.).3. EjecuciónInicia la aplicación en modo desarrollo:npm start
# o
yarn start
La aplicación se abrirá automáticamente en http://localhost:3000.Características ClaveFront-end: React con funciones, hooks y diseño moderno.Estilo: Utiliza clases de Tailwind CSS.Persistencia de Datos: Usa Firebase Firestore para almacenar las respuestas en la ruta pública /artifacts/{appId}/public/data/confite_submissions.Autenticación: Maneja la autenticación anónima o con token custom (simulada con el hook useFirebaseAuth).