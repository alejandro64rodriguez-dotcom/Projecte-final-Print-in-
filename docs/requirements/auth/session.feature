Feature: Gestión de sesiones

  Scenario: Persistencia al recargar la página
    Given un usuario con una sesión válida
    When recarga la página
    Then el usuario permanece autenticado

  Scenario: Sesión persistente
    Given un usuario que seleccionó "Mantener mi sesión iniciada"
    When cierra y vuelve a abrir el navegador
    Then el sistema restaura su sesión si sigue siendo válida

  Scenario: Sesión no persistente
    Given un usuario que no seleccionó "Mantener mi sesión iniciada"
    When finaliza la sesión del navegador
    Then el sistema no conserva las cookies de sesión

  Scenario: Renovación automática del token
    Given un usuario con una sesión válida
    When caduca su access token
    Then el sistema renueva el token automáticamente
    And mantiene al usuario autenticado

  Scenario: Token de renovación inválido
    Given un usuario con un refresh token inválido o revocado
    When el sistema intenta renovar su sesión
    Then elimina las cookies de autenticación
    And solicita una nueva autenticación

  Scenario: Inactividad del cliente
    Given un cliente con una sesión válida
    When permanece inactivo durante más de 30 minutos
    Then el sistema mantiene su sesión

  Scenario: Inactividad del administrador
    Given un administrador autenticado
    When alcanza 30 minutos de inactividad
    Then el backend invalida su acceso administrativo
    And exige una nueva autenticación con MFA
    And registra el evento de seguridad

  Scenario: Protección de los tokens
    Given un usuario autenticado
    When se almacenan sus tokens de sesión
    Then se utilizan cookies HttpOnly y SameSite
    And se utiliza Secure en producción
    And los tokens no se almacenan en localStorage