module.exports = (sequelize, DataTypes) => {
  const CandidaturaArquivo = sequelize.define(
    'candidatura_arquivo',
    {
      id_candidatura: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true
      },
      id_arquivo: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true
      },
      criadoEm: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
      }
    },
    {
      tableName: 'candidaturas_arquivos',
      schema: 'public',
      timestamps: false
    }
  );

  return CandidaturaArquivo;
};
