# VelOAtech, ciclocomputador OATech (MVP)

`web/`: TypeScript + Svelte, funciona sin datos. `server/`: Django + Postgres. Un solo contenedor sirve ambos.

`landing/`: página de presentación (HTML estático con Caddy), servicio aparte en Railway.

## Desarrollo

```sh
cd server && pip install -r requirements.txt
DEBUG=1 python manage.py migrate && DEBUG=1 python manage.py runserver
cd web && npm install && npm run dev      # http://localhost:5173
```

Sin `RESEND_API_KEY` y con `DEBUG=1`, el código de ingreso sale en la consola del servidor.
El GPS y el Bluetooth exigen HTTPS o `localhost`.

## Versión

La versión visible es `1.N`: N es el número de cambios guardados. La escribe un gancho de git; actívalo una vez por copia:

```sh
git config core.hooksPath .githooks
```

## Pruebas

```sh
cd server && DEBUG=1 python manage.py test
cd web && npm test && npm run check
```

## Railway

Proyecto `veloatech`: servicio `app` (usa `Dockerfile`) y `Postgres`. Cada subida a `main` despliega.

- Antes de desplegar: `python manage.py migrate --noinput`
- Revisión de salud: `/healthz`
- Variables: ver `.env.example`

Para administrar, entra a la aplicación con un correo de `ADMIN_EMAILS` y abre `/panel/` o `/admin/`.

## Cambiar el nombre

`web/src/brand.ts`, `web/index.html`, `web/public/manifest.webmanifest`, el texto `creator` en `web/src/engine.ts` y la variable `APP_NAME`.
