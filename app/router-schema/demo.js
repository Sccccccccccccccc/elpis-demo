module.exports = {
    '/demo/test': {
        type: 'object',
        properties: {
            name: { type: 'string' },
            age: { type: 'number' },
            gender: { type: 'string', enum: ['male', 'female'] },
            hobby: { type: 'array', items: { type: 'string' } },
        },
        required: ['name', 'age', 'gender', 'hobby']
    }
}