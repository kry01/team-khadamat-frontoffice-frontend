// generate-manifest.mjs

import fs from 'fs';

import path from 'path';

import { fileURLToPath } from 'url';

 

// Pour obtenir __dirname en ES modules

const __filename = fileURLToPath(import.meta.url);

const __dirname = path.dirname(__filename);

 

// Chemin vers votre dossier public/images/centres

const centresPath = path.join(__dirname, 'public', 'images', 'centres');

 

function generateManifests() {

    // console.log('🔍 Recherche des images dans:', centresPath);

   

    // Vérifier si le dossier existe

    if (!fs.existsSync(centresPath)) {

        console.error(' Dossier non trouvé:', centresPath);

        // console.log('📁 Vérifiez que le chemin est correct');

        return;

    }

   

    // Lire tous les centres

    const centres = fs.readdirSync(centresPath);

    // console.log(`📂 ${centres.length} centre(s) trouvé(s)`);

   

    centres.forEach(centre => {

        const centrePath = path.join(centresPath, centre);

       

        // Vérifier si c'est un dossier

        if (!fs.statSync(centrePath).isDirectory()) return;

       

        // console.log(`\n📁 Centre: ${centre}`);

       

        // Lire tous les appartements dans ce centre

        const appartements = fs.readdirSync(centrePath);

       

        appartements.forEach(appart => {

            const appartPath = path.join(centrePath, appart);

           

            // Vérifier si c'est un dossier

            if (!fs.statSync(appartPath).isDirectory()) return;

           

            // Lire tous les fichiers image

            const files = fs.readdirSync(appartPath)

                .filter(f => {

                    const ext = path.extname(f).toLowerCase();

                    return ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext);

                })

                .sort((a, b) => {

                    // Trier par numéro (1.jpg, 2.jpg, etc.)

                    const numA = parseInt(a.match(/\d+/)?.[0] || '0');

                    const numB = parseInt(b.match(/\d+/)?.[0] || '0');

                    return numA - numB;

                });

           

            if (files.length === 0) {

                // console.log(`  ⚠️  ${appart}: aucune image trouvée`);

                return;

            }

           

            // Créer le manifeste

            const manifest = {

                centre: centre,

                appartement: appart,

                images: files,

                total: files.length,

                generatedAt: new Date().toISOString()

            };

           

            // Écrire le fichier manifest.json

            const manifestPath = path.join(appartPath, 'manifest.json');

            fs.writeFileSync(

                manifestPath,

                JSON.stringify(manifest, null, 2),

                'utf8'

            );

           

            // console.log(`  ✅ ${appart}: ${files.length} image(s) → manifest.json créé`);

        });

    });

   

    // console.log('\n✨ Génération des manifests terminée !');

}

 

// Exécuter la fonction

try {

    generateManifests();

} catch (error) {

    console.error('❌ Erreur:', error.message);

}