/*
 * repositorios.test.js · contrato dos repositórios: o mesmo roteiro na memória, no código do MongoDB com um model
 * de mentira e, com TEST_MONGODB_URI, no MongoDB de verdade.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');
const { createMemoryRepository } = require('../src/repositories/memoryDevRepository');
const { createFakeDev } = require('./modeloFalso');

const URI = process.env.TEST_MONGODB_URI || '';
const JUIZ_DE_FORA = { latitude: -21.7642, longitude: -43.3503 };
const names = (list) => list.map((dev) => dev.github_username);

/* O teste apaga o banco que usa: só aceita um servidor desta máquina. */
function requireLocal(uri) {
    if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(uri)) throw new Error('TEST_MONGODB_URI só aceita um MongoDB local.');
}

/* Carrega o mongoDevRepository com o model dado no lugar do Mongoose; não precisa do pacote nem do banco. */
function loadMongoWith(Dev) {
    const target = require.resolve('../src/repositories/mongoDevRepository');
    const model = require.resolve('../src/models/Dev');
    const clear = () => [target, model].forEach((file) => delete require.cache[file]);
    clear();
    require.cache[model] = { id: model, filename: model, loaded: true, exports: Dev };
    try {
        return require(target);
    } finally {
        clear();
    }
}

/* Percorre todas as operações que a API usa. */
async function script(repository) {
    /* A espera separa as datas de criação, que ordenam a lista. */
    const add = async (username, techs, place) => {
        await wait(5);
        return repository.create({ github_username: username, name: `Nome ${username}`, avatar_url: 'https://avatars.example/1', bio: '', techs, ...place });
    };
    const longe = { latitude: -22.9068, longitude: -43.1729 };
    const ana = await add('Ana', ['react', 'node.js'], { latitude: -21.8, longitude: -43.35 });
    await add('bia', ['react'], JUIZ_DE_FORA);
    await add('rio', ['react'], longe);
    assert.equal(ana.github_username, 'ana', 'o usuário é guardado em minúsculas');
    assert.deepEqual(ana.location, { type: 'Point', coordinates: [-43.35, -21.8] }, 'o ponto é [longitude, latitude]');
    await assert.rejects(add('ANA', ['vue'], longe), (error) => error.code === 11000);

    assert.deepEqual(names(await repository.list()), ['rio', 'bia', 'ana'], 'do mais novo para o mais antigo');
    assert.equal((await repository.findByUsername('ANA')).name, 'Nome Ana');
    assert.equal(await repository.findByUsername('ninguem'), null);

    const search = (techs, maxDistance) => repository.searchNear({ ...JUIZ_DE_FORA, techs, maxDistance });
    assert.deepEqual(names(await search(['react'], 10_000)), ['bia', 'ana'], 'do mais perto para o mais longe, dentro do raio');
    assert.deepEqual(names(await search(['react'], 1_000)), ['bia']);
    assert.deepEqual(names(await search(['node.js', 'vue'], 10_000)), ['ana'], 'basta uma das tecnologias');
    assert.deepEqual(await search(['vue'], 10_000), []);

    const techs = await repository.updateByUsername('Ana', { techs: ['vue'] });
    assert.deepEqual(techs.techs, ['vue'], 'a atualização devolve o cadastro já alterado');
    assert.deepEqual(techs.location.coordinates, [-43.35, -21.8], 'sem coordenadas, o lugar não muda');
    const moved = await repository.updateByUsername('ana', longe);
    assert.deepEqual(moved.location.coordinates, [longe.longitude, longe.latitude]);
    assert.deepEqual(moved.techs, ['vue'], 'sem tecnologias, elas não mudam');
    assert.deepEqual(await search(['vue'], 10_000), []);
    assert.equal(await repository.updateByUsername('ninguem', { techs: ['vue'] }), null);

    assert.equal(await repository.deleteByUsername('ANA'), true);
    assert.equal(await repository.deleteByUsername('ana'), false);
    assert.deepEqual(names(await repository.list()), ['rio', 'bia']);
}

test('contrato dos repositórios: memória', () => script(createMemoryRepository()));

test('contrato dos repositórios: código do MongoDB, com model de mentira', () => script(loadMongoWith(createFakeDev())));

test('contrato dos repositórios: MongoDB', { skip: URI || process.env.CI ? false : 'sem TEST_MONGODB_URI' }, async () => {
    assert.ok(URI, 'No CI, este teste não pode ser pulado: defina TEST_MONGODB_URI.');
    requireLocal(URI);
    const mongoose = require('mongoose');
    const Dev = require('../src/models/Dev');
    const repository = require('../src/repositories/mongoDevRepository');
    await mongoose.connect(URI, { dbName: 'dev_radar_teste', serverSelectionTimeoutMS: 10_000 });
    try {
        await mongoose.connection.dropDatabase();
        await Dev.createIndexes();
        /* Sem o índice 2dsphere, o $near da busca por distância dá erro */
        const indexes = await Dev.collection.indexes();
        assert.ok(indexes.some(({ key }) => key.location === '2dsphere'), 'o índice 2dsphere é criado');
        await script(repository);
        await mongoose.connection.dropDatabase();
    } finally {
        await mongoose.disconnect();
    }
});
/* fim de repositorios.test.js */
