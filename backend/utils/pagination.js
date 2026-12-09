function getPagination(query) {
    const requested = query.page !== undefined || query.limit !== undefined;
    if (!requested) return { requested: false };

    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 10 : Number(query.limit);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1) {
        return { error: 'Los parámetros page y limit deben ser enteros positivos' };
    }

    return {
        requested: true,
        page,
        limit,
        offset: (page - 1) * limit
    };
}

function setPaginationHeaders(res, pagination, total) {
    if (!pagination.requested) return;

    res.set({
        'X-Total-Count': String(total),
        'X-Page': String(pagination.page),
        'X-Limit': String(pagination.limit),
        'X-Total-Pages': String(Math.ceil(total / pagination.limit))
    });
}

module.exports = { getPagination, setPaginationHeaders };
