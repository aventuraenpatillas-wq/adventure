// Exención de responsabilidad (waiver): texto editable y firmas por reserva.
const { get, put } = require('@vercel/blob');
const { readJson, writeJson } = require('./store');

const DEFAULT = {
  title: 'Exención de responsabilidad y aceptación de riesgos',
  body: 'Entiendo que las actividades de Adventure and Water Sports (kayak, paddleboard, snorkel, jet ski, caminatas y otras actividades al aire libre) tienen riesgos propios, como caídas, golpes, cortaduras, insolación, cansancio, cambios del clima y del mar, y contacto con animales o plantas.\n\n' +
    'Declaro que estoy en condiciones físicas para participar, que sé nadar o que usaré chaleco salvavidas en todo momento en el agua, y que informaré al guía de cualquier condición médica, alergia o medicamento.\n\n' +
    'Me comprometo a seguir las instrucciones de seguridad de los guías. Acepto que el guía puede cambiar, acortar o cancelar la actividad por seguridad o por el clima.\n\n' +
    'Acepto voluntariamente estos riesgos y libero a Adventure and Water Sports, sus dueños, guías y empleados de reclamaciones por lesiones o pérdidas que resulten de los riesgos propios de la actividad, salvo en casos de negligencia grave.\n\n' +
    'Autorizo que se me brinden primeros auxilios y se pida ayuda médica si fuera necesario. Si firmo por menores de edad, declaro que soy su padre, madre o tutor legal y acepto estos términos en su nombre.',
  version: 1,
};
async function loadText() { return { ...DEFAULT, ...(await readJson('config/waiver.json', {})) }; }
async function saveText(t) { await writeJson('config/waiver.json', t); }
async function readSigned(id) {
  const r = await get('waivers/' + id + '.json', { access: 'private' }).catch(() => null);
  return r && r.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : null;
}
async function saveSigned(id, rec) { await put('waivers/' + id + '.json', JSON.stringify(rec), { access: 'private', contentType: 'application/json', allowOverwrite: true }); }
module.exports = { DEFAULT, loadText, saveText, readSigned, saveSigned };
