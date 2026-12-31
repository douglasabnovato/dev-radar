/*
 * schemas.js · validação de entrada com zod: usuário do GitHub, tecnologias e coordenadas válidas.
 */
const { z } = require('zod');
const parseStringAsArray = require('../utils/parseStringAsArray');

const latitude = z.coerce.number({ error: 'Informe a latitude.' }).min(-90, 'Latitude: entre -90 e 90.').max(90, 'Latitude: entre -90 e 90.');
const longitude = z.coerce.number({ error: 'Informe a longitude.' }).min(-180, 'Longitude: entre -180 e 180.').max(180, 'Longitude: entre -180 e 180.');
/* Posição guardada: 2 casas decimais, cerca de 1 km, venha do site, do app ou direto na API. A da busca não é guardada e fica exata */
const aproximada = (valor) => Math.round(valor * 100) / 100;
const latitudeGuardada = latitude.transform(aproximada);
const longitudeGuardada = longitude.transform(aproximada);
/* Só vírgulas e espaços não contam: o dev ficaria sem tecnologia e nunca apareceria na busca */
const techs = z
    .string({ error: 'Informe ao menos uma tecnologia.' })
    .trim()
    .max(200, 'Tecnologias: até 200 letras.')
    .refine((lista) => parseStringAsArray(lista).length > 0, 'Informe ao menos uma tecnologia.');
const githubUsername = z
    .string({ error: 'Informe o usuário do GitHub.' })
    .trim()
    .regex(/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, 'Usuário do GitHub inválido. Use só o nome, sem @ nem espaço.');

module.exports = {
    createDev: z.object({ github_username: githubUsername, techs, latitude: latitudeGuardada, longitude: longitudeGuardada }),
    updateDev: z.object({ techs: techs.optional(), latitude: latitudeGuardada.optional(), longitude: longitudeGuardada.optional() })
        .refine((data) => (data.latitude === undefined) === (data.longitude === undefined), 'Envie latitude e longitude juntas.'),
    search: z.object({ techs, latitude, longitude }),
    githubUsername,
};
/* fim de schemas.js */
