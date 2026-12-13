# Guía paso a paso: Activar sincronización en tiempo real (Firebase Gratis)

Esta guía está pensada para personas **sin experiencia en programación**. En menos de **5 minutos** lograrás que **Nicolás** y **Carmina** vean los mismos cambios al instante (y puedan tachar compras aunque se vaya la señal en el supermercado).

> **Nota:** Mientras no hagas estos pasos, **Menú Campo** ya funciona al 100 % en **Modo local (sin sync)** guardando todo en el celular actual.

---

## Paso 1: Crear un proyecto gratuito en Firebase (Plan Spark)

1. Abre [https://console.firebase.google.com](https://console.firebase.google.com) e inicia sesión con una cuenta de Google (por ejemplo, Gmail).
2. Haz clic en el botón azul **«Crear un proyecto»** (o *Add project*).
3. **Nombre del proyecto:** escribe `menu-campo` y haz clic en **«Continuar»**.
4. **Google Analytics:** desactiva el interruptor (*no lo necesitamos*) y haz clic en **«Crear proyecto»**.
5. Espera unos 15 segundos y haz clic en **«Continuar»**.
6. Verifica en la esquina inferior izquierda que diga **Plan Spark (Gratuito)** — no necesitas ingresar tarjeta de crédito.

---

## Paso 2: Habilitar la base de datos Firestore

1. En el menú lateral izquierdo, haz clic en **«Compilación»** (*Build*) → **«Firestore Database»**.
2. Haz clic en el botón **«Crear base de datos»** (*Create database*).
3. **Ubicación:** elige la más cercana (por ejemplo `southamerica-east1` o `us-east1`) y haz clic en **«Siguiente»**.
4. **Reglas de seguridad:** elige **«Comenzar en modo de producción»** (*Start in production mode*) y haz clic en **«Crear»**.

---

## Paso 3: Configurar reglas seguras de Firestore (IMPORTANTE)

> ⚠️ **ADVERTENCIA DE SEGURIDAD:**
> **Nunca dejes reglas abiertas globales** como `allow read, write: if true;` en `/{document=**}`. Eso permitiría que cualquier persona que encuentre tu `projectId` lea, borre o llene toda tu base de datos.

Como **Menú Campo** no usa cuentas/OAuth (para mantener acceso sin fricción), aplica estas **3 protecciones obligatorias**:

1. **Elige un ID de espacio secreto e imposible de adivinar** (ej. `campo-7k9x2m4p8q1w`) y úsalo tanto en las reglas de abajo como en la variable `VITE_FIREBASE_SPACE_ID`.
2. **Bloquea el listado de documentos (`list`)** y todo el resto de la base de datos.
3. **Valida el esquema y tamaño** para que solo se acepten documentos válidos de Menú Campo (máximo 500 KB).

En **Firestore Database** → pestaña **«Reglas»** (*Rules*), pega esto reemplazando `TU_ID_SECRETO_LARGO` por tu código privado (mínimo 16 caracteres aleatorios):

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Bloquear por defecto cualquier colección o listado
    match /{document=**} {
      allow read, write: if false;
    }

    // Permitir acceso únicamente al documento con tu ID secreto exacto
    // (sin permitir listar otros documentos y validando estructura y tamaño)
    match /menuCampoSpaces/TU_ID_SECRETO_LARGO {
      allow get: if true;
      allow list: if false;
      allow create, update: if request.resource.data.keys().hasAll([
          'version', 'activeTripId', 'trips', 'catalog', 'basics', 'combos', 'updatedAt'
        ])
        && request.resource.data.trips is list
        && request.resource.data.trips.size() >= 1
        && request.resource.data.trips.size() <= 50
        && request.resource.data.catalog is list
        && request.resource.data.catalog.size() <= 500
        && request.resource.data.basics is list
        && request.resource.data.basics.size() <= 200;
      allow delete: if false;
    }
  }
}
```

Haz clic en **«Publicar»** (*Publish*).

### ¿Quieres aún más seguridad en producción?
- **Opción recomendada (Firebase App Check):** En Firebase Console → *Compilación* → **App Check**, registra tu dominio de Netlify/Vercel con reCAPTCHA v3 y activa *Enforce* para Firestore. Así solo tu dominio web publicado podrá escribir en la base.
- **Restricción de API Key:** En Google Cloud Console → *APIs y servicios* → *Credenciales*, limita tu `Browser key` a tu dominio publicado (ej. `https://tu-app.netlify.app/*`).
- **Si algún día sospechas exposición:** simplemente cambia `TU_ID_SECRETO_LARGO` por uno nuevo en las Reglas y en `VITE_FIREBASE_SPACE_ID`.

---

## Paso 4: Copiar las credenciales de la app web

1. Haz clic en el ícono de **engranaje** (arriba a la izquierda, junto a *Descripción general del proyecto*) → **«Configuración del proyecto»** (*Project settings*).
2. Baja hasta la sección **«Tus apps»** (*Your apps*) y haz clic en el ícono **Web (`</>`)**.
3. **Sobrenombre de la app:** escribe `Menú Campo Web` y haz clic en **«Registrar app»** (no marques Firebase Hosting).
4. Verás un recuadro con `firebaseConfig` (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
5. Deja esta pantalla abierta para copiar cada valor en el siguiente paso.

---

## Paso 5: Configurar las variables de entorno

> **Importante:** Nunca subas tu archivo `.env` a GitHub (ya está bloqueado en `.gitignore`).

### Opción A — En tu computadora (archivo `.env`)

1. Copia `.env.example` y renómbralo a `.env`.
2. Pega tus valores de Firebase, un PIN propio de 4 dígitos y tu `VITE_FIREBASE_SPACE_ID`:

```env
VITE_APP_PIN=2026
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=menu-campo-xxxx.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=menu-campo-xxxx
VITE_FIREBASE_STORAGE_BUCKET=menu-campo-xxxx.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
VITE_FIREBASE_APP_ID=1:1234567890:web:abcdef123456
VITE_FIREBASE_SPACE_ID=TU_ID_SECRETO_LARGO
```

3. Reinicia el servidor (`npm run dev`) o vuelve a generar la app (`npm run build`).

---

### Opción B — En Netlify

1. Entra a tu sitio en [app.netlify.com](https://app.netlify.com).
2. Menú izquierdo: **Site configuration** → **Environment variables** → **Add a variable**.
3. Agrega las variables `VITE_FIREBASE_*`, `VITE_FIREBASE_SPACE_ID` y `VITE_APP_PIN`.
4. Ve a **Deploys** → **Trigger deploy** → **Deploy site**.

---

### Opción C — En Vercel

1. Entra a tu proyecto en [vercel.com](https://vercel.com).
2. Pestaña **Settings** → **Environment Variables**.
3. Agrega las variables `VITE_FIREBASE_*`, `VITE_FIREBASE_SPACE_ID` y `VITE_APP_PIN` en *Production*.
4. Ve a **Deployments**, abre `⋯` en el último deploy y elige **Redeploy**.

---

### Opción D — En GitHub Pages (GitHub Actions)

1. Abre tu repositorio en GitHub (`https://github.com/npmadge-ship-it/menu-campo`).
2. Ve a **Settings** → **Secrets and variables** → **Actions** → botón **«New repository secret»**.
3. Crea un secreto por cada variable de Firebase (y tu PIN si deseas cambiarlo):
   - `VITE_APP_PIN` *(opcional, 4 dígitos)*
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_SPACE_ID` *(recomendado: tu ID secreto largo del Paso 3)*
4. Para aplicar los secretos y activar la sincronización entre dispositivos, ve a la pestaña **Actions** → selecciona **«Deploy Menú Campo to GitHub Pages»** → haz clic en **«Run workflow»** → **«Run workflow»** (espera ~1 minuto hasta que salga en verde).

---

## Paso 6: Comprobar que funciona

1. Abre **Menú Campo** en los celulares de Nicolás y Carmina.
2. Toca el ícono de **Ajustes** (engranaje arriba a la derecha).
3. El badge superior debe decir **«Sync en tiempo real activo»** en verde (en lugar de *Modo local*).
4. Prueba tachar un ingrediente en un celular: en ~1 segundo aparecerá tachado en el otro. Si apagas el Wi-Fi / datos y tachas algo, se guarda al instante y sincroniza solo cuando vuelve la señal.
