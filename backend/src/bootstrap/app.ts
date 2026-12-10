import express from "express";
import vehicleRoutes from '../modules/Vehicle/infraestructure/routes/Vehicle.routes'
import userRoutes from '../modules/User/infraestructure/routes/User.routes'
import visitorRoutes from '../modules/Visitors/infraestructure/routes/Visitor.routes'
import incidentRoutes from '../modules/Incidents/infraestructure/routes/Incident.routes'
import AccessRecord from '../modules/Parking/infraestructure/routes/AccessRecord.routes'
import parkingZoneRoutes from '../modules/Parking/infraestructure/routes/ParkingZone.routes'
import { AppDataSource } from "../shared/config/database";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "../shared/config/swagger";
export function createApp() {
  const app = express();
  const cors = require('cors');
  app.use(express.json());
  app.use(cors());
  app.use('/vehicles', vehicleRoutes);
  app.use('/users', userRoutes);
  app.use('/visitors', visitorRoutes);
  app.use('/incidents', incidentRoutes);
  app.use('/parking', AccessRecord);
  app.use('/parkingZone', parkingZoneRoutes);
  app.get('/health', async (_req, res) => {
    await AppDataSource.query('SELECT 1');
    res.send('ok');
  });
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  
  return app;
}