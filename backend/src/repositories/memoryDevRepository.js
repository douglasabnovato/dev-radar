/*
 * memoryDevRepository.js · repositório em memória com o mesmo contrato do mongoDevRepository (testes e demonstração local).
 */
const calculateDistance = require('../utils/calculateDistance');

/* Cria um repositório vazio; os dados somem quando o processo para. */
function createMemoryRepository() {
    const devs = new Map();
    let nextId = 1;
    return {
        list: async () => [...devs.values()].reverse(),
        findByUsername: async (username) => devs.get(username.toLowerCase()) || null,
        /* Usuário em minúsculas e único, como no índice do MongoDB (erro 11000). */
        create: async ({ latitude, longitude, ...data }) => {
            const github_username = data.github_username.toLowerCase();
            if (devs.has(github_username)) throw Object.assign(new Error('Dev já cadastrado.'), { code: 11000 });
            const dev = { _id: String(nextId++), ...data, github_username, location: { type: 'Point', coordinates: [longitude, latitude] } };
            devs.set(github_username, dev);
            return dev;
        },
        updateByUsername: async (username, { techs, latitude, longitude }) => {
            const dev = devs.get(username.toLowerCase());
            if (!dev) return null;
            if (techs) dev.techs = techs;
            if (latitude !== undefined) dev.location = { type: 'Point', coordinates: [longitude, latitude] };
            return dev;
        },
        deleteByUsername: async (username) => devs.delete(username.toLowerCase()),
        /* Do mais perto para o mais longe, como o $near. */
        searchNear: async ({ latitude, longitude, techs, maxDistance }) =>
            [...devs.values()]
                .filter((dev) => dev.techs.some((tech) => techs.includes(tech)))
                .map((dev) => ({ dev, meters: calculateDistance({ latitude, longitude }, { latitude: dev.location.coordinates[1], longitude: dev.location.coordinates[0] }) * 1000 }))
                .filter(({ meters }) => meters <= maxDistance)
                .sort((a, b) => a.meters - b.meters)
                .map(({ dev }) => dev),
    };
}

module.exports = { createMemoryRepository };
/* fim de memoryDevRepository.js */
