Feature: Registro de usuario

  Scenario: Registro válido
    Given un visitante sin cuenta
    When introduce todos los datos válidos
    Then se crea una cuenta con rol "user"
    And se envía un correo de verificación
    And la cuenta queda pendiente de verificación

  Scenario Outline: Contraseña inválida
    Given un visitante en el formulario de registro
    When introduce la contraseña "<password>"
    Then el sistema rechaza el registro

    Examples:
      | password          |
      | Abc123            |
      | contrasenasegura1 |
      | ContrasenaSegura  |

  Scenario: Contraseñas diferentes
    Given un visitante en el formulario de registro
    When la contraseña y su confirmación no coinciden
    Then el sistema rechaza el registro

  Scenario: Email registrado previamente
    Given un correo electrónico ya registrado
    When el visitante intenta registrarse
    Then el sistema no crea una cuenta duplicada
    And no revela la existencia de la cuenta

  Scenario: Intento de asignación de rol administrador
    Given un visitante sin cuenta
    When intenta registrarse con el rol "admin"
    Then el servidor rechaza la petición

  Scenario: Visibilidad de contraseña
    Given un visitante en el formulario de registro
    When pulsa el botón de mostrar contraseña
    Then puede visualizar la contraseña introducida
    And puede volver a ocultarla