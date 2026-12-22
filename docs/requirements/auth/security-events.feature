Feature: Registro de eventos de seguridad

  Scenario: Registro de eventos de autenticación
    Given un usuario que realiza una operación de autenticación
    When la operación finaliza
    Then el sistema registra el evento mediante Supabase Auth

  Scenario: Registro de eventos de seguridad personalizados
    Given una operación de seguridad gestionada por NestJS
    When se produce un bloqueo, desbloqueo o acceso denegado
    Then el sistema registra el evento en "security_events"

  Scenario: Cambio de rol
    Given una operación privilegiada autorizada
    When se modifica el rol de un usuario
    Then el sistema registra el usuario afectado
    And identifica al responsable de la operación
    And almacena el rol anterior y el nuevo

  Scenario: Cambios en la seguridad de la cuenta
    Given un usuario registrado
    When modifica su contraseña, correo electrónico o configuración MFA
    Then el sistema registra el evento de seguridad

  Scenario: Revocación por inactividad administrativa
    Given un administrador con una sesión válida
    When el backend detecta 30 minutos de inactividad
    Then revoca el acceso administrativo
    And registra el evento de seguridad

  Scenario: Protección de información sensible
    Given una operación que genera un registro de seguridad
    When el sistema almacena el evento
    Then no registra contraseñas, tokens ni claves privadas
    And no almacena correos introducidos en intentos fallidos

  Scenario: Integridad de los registros
    Given un evento de seguridad almacenado
    When el rol de aplicación intenta modificarlo o eliminarlo
    Then la base de datos rechaza la operación

  Scenario: Acceso no autorizado a registros
    Given un usuario sin permisos de auditoría
    When intenta consultar los registros de seguridad
    Then el sistema deniega el acceso

  Scenario: Retención de registros
    Given registros de seguridad con más de 90 días
    When se ejecuta la tarea programada de limpieza
    Then se eliminan mediante una operación privilegiada

  Scenario: Detección de actividad sospechosa
    Given múltiples intentos fallidos o cambios de rol sospechosos
    When se alcanza el umbral de seguridad establecido
    Then el sistema genera una alerta

  Scenario: Prevención de registros duplicados
    Given un evento registrado por Supabase Auth
    When NestJS procesa la misma operación
    Then no duplica innecesariamente el evento