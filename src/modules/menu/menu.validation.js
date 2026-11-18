
import { body, param } from "express-validator";


function validateUniqueComponentOrders(components) {
  if (!Array.isArray(components)) {
    return true;
  }

  const orders = components.map(
    (component) => Number(component.componentOrder)
  );

  if (new Set(orders).size !== orders.length) {
    throw new Error(
      "Duplicate component orders are not allowed within a menu"
    );
  }

  return true;
}


const menuIdValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid menu ID"),
];

// Create menu
const createMenuValidation = [
  body("moduleName")
    .trim()
    .notEmpty()
    .withMessage("Menu name is required"),

  body("moduleKey")
    .trim()
    .notEmpty()
    .withMessage("Menu key is required")
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage("Menu key can only contain letters, numbers, _ and -"),

  body("moduleUrl")
    .optional({ nullable: true })
    .isString()
    .withMessage("Menu URL must be a string"),

  body("moduleIcon")
    .optional({ nullable: true })
    .isString()
    .withMessage("Menu icon must be a string"),

  body("menuType")
    .isIn(["primary", "secondary"])
    .withMessage("Menu type must be primary or secondary"),

  body("parentModuleId")
    .optional({ nullable: true })
    .isMongoId()
    .withMessage("Invalid parent menu ID"),

  body("moduleOrder")
    .isInt({ min: 1 })
    .withMessage("Menu order must be a positive integer"),

  body("components")
    .isArray()
    .withMessage("Components must be an array"),

  body("components.*.componentName")
    .trim()
    .notEmpty()
    .withMessage("Component name is required"),

  body("components.*.componentKey")
    .trim()
    .notEmpty()
    .withMessage("Component key is required")
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage("Invalid component key"),

  body("components.*.componentOrder")
    .isInt({ min: 1 })
    .withMessage("Component order must be a positive integer"),

    body("components").custom(validateUniqueComponentOrders),
];

// Update menu
const updateMenuValidation = [
  ...menuIdValidation,

  body("moduleName")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Menu name cannot be empty"),

  body("moduleKey")
    .optional()
    .trim()
    .notEmpty()
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage("Invalid menu key"),

  body("moduleUrl")
    .optional({ nullable: true })
    .isString()
    .withMessage("Menu URL must be a string"),

  body("moduleIcon")
    .optional({ nullable: true })
    .isString()
    .withMessage("Menu icon must be a string"),

    body("components.*._id")
  .optional()
  .isMongoId()
  .withMessage("Invalid component ID"),

  body("menuType")
    .optional()
    .isIn(["primary", "secondary"])
    .withMessage("Menu type must be primary or secondary"),

  body("parentModuleId")
    .optional({ nullable: true })
    .isMongoId()
    .withMessage("Invalid parent menu ID"),

  body("moduleOrder")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Menu order must be a positive integer"),

  body("components")
    .optional()
    .isArray()
    .withMessage("Components must be an array"),

  body("components.*.componentName")
    .if(body("components").exists())
    .trim()
    .notEmpty()
    .withMessage("Component name is required"),

  body("components.*.componentKey")
    .if(body("components").exists())
    .trim()
    .notEmpty()
    .withMessage("Component key is required")
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage("Invalid component key"),

  body("components.*.componentOrder")
    .if(body("components").exists())
    .isInt({ min: 1 })
    .withMessage("Component order must be a positive integer"),

body("components")
  .optional()
  .isArray()
  .withMessage("Components must be an array"),

body("components").custom(validateUniqueComponentOrders),

];

// Activate / deactivate menu
const updateMenuStatusValidation = [
  ...menuIdValidation,

  body("isActive")
    .exists()
    .withMessage("isActive is required")
    .bail()
    .isBoolean({ strict: true })
    .withMessage("isActive must be true or false"),
];

// Get menu by ID
const getMenuByIdValidation = [
  ...menuIdValidation,
];

const componentParamsValidation = [
  param("menuId")
    .isMongoId()
    .withMessage("Invalid menu ID"),

  param("componentId")
    .isMongoId()
    .withMessage("Invalid component ID"),
];



export {
  createMenuValidation,
  updateMenuValidation,
  updateMenuStatusValidation,
  getMenuByIdValidation,
  componentParamsValidation
};
