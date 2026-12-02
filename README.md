# Obstetricia Académica

Simulador estático de examen final de Obstetricia. Incluye 50 casos de opción múltiple de nivel intermedio y avanzado, orden aleatorio, retroalimentación inmediata, avance guardado en el navegador y resumen visual por tema.

## Contenido

- `index.html`, `styles.css`, `app.js` y `questions.js`: aplicación web en español, sin dependencias de servidor ni base de datos.
- `Dockerfile` y `nginx.conf`: imagen lista para servir el sitio con Nginx en el puerto `80`.
- El examen toma las 50 preguntas del banco y las presenta en orden aleatorio. Cada nuevo simulacro cambia el orden.
- El nombre y el progreso se guardan en `localStorage` del navegador usado. No se envían datos a un servidor.

## Ejecutar localmente

Se puede abrir `index.html` en un navegador. Para probar la misma imagen que se desplegará, desde esta carpeta ejecuta:

```sh
docker build -t obstetricia-academica .
docker run --rm -p 8080:80 obstetricia-academica
```

Después abre `http://localhost:8080`.

## Desplegar en Dokploy

### 1. Sube estos archivos a un repositorio

Guarda el contenido de esta carpeta `outputs` en el repositorio que conectarás a Dokploy. El `Dockerfile` debe quedar en la raíz del contexto de construcción junto con `index.html`, `styles.css`, `app.js`, `questions.js` y `nginx.conf`.

### 2. Crea la aplicación

1. En Dokploy, crea o abre un proyecto y selecciona **Create Service → Application**.
2. Conecta el proveedor Git y el repositorio que contiene los archivos.
3. En **Build Type**, elige **Dockerfile**.
4. Configura el directorio raíz/contexto para que apunte a la carpeta donde están estos archivos. Si subiste `outputs` como raíz del repositorio, usa `.`.
5. Indica `Dockerfile` como ruta del Dockerfile y guarda.
6. Pulsa **Deploy** y espera a que el despliegue termine correctamente.

No se requieren variables de entorno, base de datos, puertos publicados manualmente ni volúmenes.

### 3. Conecta un dominio

1. En el proveedor DNS de tu dominio, crea un registro **A** para el host deseado (por ejemplo, `@` para el dominio principal o `practica` para `practica.tudominio.com`) y apunta al IPv4 público de tu VPS. Para `www`, puedes crear un CNAME hacia el dominio principal.
2. Espera la propagación DNS y confirma que el dominio apunta al VPS.
3. En la aplicación de Dokploy, abre **Domains → Create Domain**.
4. Escribe el host, usa la ruta `/` y define **Container Port `80`**.
5. Activa HTTPS y el certificado **Let's Encrypt**; crea el dominio.
6. Comprueba el sitio con `https://tu-dominio`.

Dokploy enruta los dominios mediante Traefik hacia el puerto interno del contenedor; no hace falta exponer el puerto 80 directamente como puerto público de la aplicación. Para el dominio y HTTPS, el DNS debe apuntar al VPS y los puertos 80/443 del servidor deben estar disponibles para Traefik.

### 4. Actualizar la aplicación

Haz cambios en los archivos y súbelos al repositorio conectado. Desde Dokploy, ejecuta un nuevo despliegue (o habilita despliegues automáticos por cambios en Git).

## Experiencia y límites

- El simulacro no tiene cronómetro y permite recorrer las preguntas respondidas. Para avanzar de cada pregunta es necesario seleccionar una alternativa.
- Si cierras la página, puedes continuar el simulacro desde el mismo navegador y dispositivo. Limpiar los datos del navegador borra el progreso.
- El resumen temático muestra los aciertos sobre las preguntas que tocaron en el intento; usa los bloques con menor porcentaje para organizar el repaso.
- El material es de estudio y no sustituye guías clínicas vigentes, supervisión docente ni protocolos del establecimiento.

## Base del contenido

El banco toma como referencia el temario de nueve bloques, los ejemplos de examen y el material didáctico de Obstetricia Patológica y Emergencias compartidos en la conversación. Cuando los umbrales o conductas varían entre guías, la aplicación explicita el criterio diagnóstico utilizado o remite al protocolo local del curso.

Referencias de consulta para el enfoque de emergencias y prevención:

- Ministerio de Salud del Perú, [Guías de práctica clínica y de procedimientos en obstetricia y perinatología (INMP)](https://www.gob.pe/institucion/minsa/informes-publicaciones/314113-guias-de-practica-clinica-y-de-procedimientos-en-obstetricia-y-perinatologia).
- Ministerio de Salud del Perú, [Guía técnica de emergencias obstétricas según nivel de capacidad resolutiva](https://www.gob.pe/institucion/minsa/informes-publicaciones/352824-guia-tecnica-guias-de-practica-clinica-para-la-atencion-de-emergencias-obstetricas-segun-nivel-de-capacidad-resolutiva).
- OMS, [Recomendaciones para la atención prenatal](https://www.who.int/teams/maternal-newborn-child-adolescent-health-and-ageing/handbooks/programme-manager-s-handbook-mncah/recommendations-on-interventions-along-life-course/maternal).
