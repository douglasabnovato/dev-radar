/*
 * modeloFalso.js · model do Mongoose de mentira, em memória, só com o que o mongoDevRepository usa; o resto é recusado.
 */
const { randomBytes } = require('node:crypto');
const calculateDistance = require('../src/utils/calculateDistance');

/* Distância em metros entre um ponto GeoJSON e o centro do $near. */
function metersTo(point, { $geometry }) {
    const read = ([longitude, latitude]) => ({ latitude, longitude });
    return calculateDistance(read(point.coordinates), read($geometry.coordinates)) * 1000;
}

/* Um campo atende à condição? */
function matchesField(value, condition) {
    if (typeof condition !== 'object') return value === condition;
    const [[operator, content], ...others] = Object.entries(condition);
    if (others.length === 0 && operator === '$in') return value.some((item) => content.includes(item));
    if (others.length === 0 && operator === '$near') return metersTo(value, content) <= content.$maxDistance;
    throw new Error(`Condição fora do modelo de teste: ${JSON.stringify(condition)}`);
}

/* Sem lean(), o Mongoose devolve um documento: dá para ler os campos, mas espalhar com ... não copia nenhum. */
const asDocument = (doc) => Object.create(doc, { toObject: { value: () => structuredClone(doc) } });

/* Consulta que só roda no await, como a do Mongoose. */
class Query {
    constructor(run) {
        this.run = run;
        this.steps = [];
        this.isLean = false;
    }
    sort(spec) {
        const [[key, direction]] = Object.entries(spec);
        this.steps.push((list) => [...list].sort((a, b) => (a[key] - b[key]) * direction));
        return this;
    }
    limit(size) {
        this.steps.push((list) => list.slice(0, size));
        return this;
    }
    lean() {
        this.isLean = true;
        return this;
    }
    async exec() {
        const out = this.steps.reduce((list, step) => step(list), await this.run());
        const one = (doc) => doc && (this.isLean ? structuredClone(doc) : asDocument(doc));
        return Array.isArray(out) ? out.map(one) : one(out);
    }
    then(ok, fail) {
        return this.exec().then(ok, fail);
    }
}

/* Cria o Model: usuário único e em minúsculas, e $near do mais perto para o mais longe. */
function createFakeDev() {
    const docs = [];
    const select = (filter = {}) => {
        const found = docs.filter((doc) => Object.entries(filter).every(([key, condition]) => matchesField(doc[key], condition)));
        const near = filter.location?.$near;
        return near ? found.sort((a, b) => metersTo(a.location, near) - metersTo(b.location, near)) : found;
    };
    return {
        async create({ name, github_username, bio = '', avatar_url, techs, location }) {
            const username = github_username.trim().toLowerCase();
            if (docs.some((doc) => doc.github_username === username)) throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
            const doc = { _id: randomBytes(12).toString('hex'), name, github_username: username, bio, avatar_url, techs, location, createdAt: new Date() };
            docs.push(doc);
            return asDocument(doc);
        },
        find: (filter) => new Query(async () => select(filter)),
        findOne: (filter) => new Query(async () => select(filter)[0] || null),
        findOneAndUpdate: (filter, changes, options = {}) =>
            new Query(async () => {
                const [doc] = select(filter);
                if (!doc) return null;
                const before = structuredClone(doc);
                Object.assign(doc, changes);
                return options.returnDocument === 'after' ? doc : before;
            }),
        async deleteOne(filter) {
            const [doc] = select(filter);
            if (doc) docs.splice(docs.indexOf(doc), 1);
            return { deletedCount: doc ? 1 : 0 };
        },
    };
}

module.exports = { createFakeDev };
/* fim de modeloFalso.js */
