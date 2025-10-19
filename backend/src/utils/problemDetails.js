function buildProblem({ status = 500, title, detail, type = 'about:blank', instance, errors }) {
  const problem = {
    type,
    title: title || 'Erro inesperado',
    status,
    detail: detail || 'Ocorreu um erro ao processar a requisição.'
  };

  if (instance) problem.instance = instance;
  if (errors && Object.keys(errors).length) problem.errors = errors;

  return problem;
}

function sendProblem(res, options) {
  const problem = buildProblem(options);
  return res
    .status(problem.status)
    .type('application/problem+json')
    .json(problem);
}

module.exports = {
  buildProblem,
  sendProblem
};
