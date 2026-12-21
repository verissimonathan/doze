# Segurança

Envie uma vulnerabilidade pelo recurso de comunicação privada de segurança do repositório, se disponível. Caso não esteja habilitado, solicite ao mantenedor um canal privado sem publicar os detalhes. Inclua apenas versões, dados sintéticos e o impacto observado. Não publique chaves, cookies, dumps nem dados de terceiros.

Mantenha app e MCP atrás de TLS, restrinja cadastros em instalações privadas e mantenha runtime e banco em rede privada. Use um token por cliente. Revogue acessos e rotacione credenciais comprometidas no respectivo provedor. Planeje a migração das chaves cifradas antes de trocar DATA_KEY.

O executor de código é opcional. Use host isolado e confiável. Confira as [restrições operacionais](docs/operacao.md) antes de ativá-lo. O projeto ainda requer avaliação independente para hospedar código de usuários não confiáveis em escala.
