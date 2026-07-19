#!/usr/bin/env node

/**
 * Image to WebP Converter using Sharp
 * 
 * This script converts PNG, JPEG, and JPG images to WebP format while preserving
 * the directory structure. It creates a new output directory with the same
 * structure as the input directory.
 */

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

// Colors for console output
const colors = {
    reset: '\x1b[0m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m'
};

// Default configuration
const config = {
    quality: 80,
    dryRun: false,
    verbose: false,
    supportedExtensions: ['.png', '.jpg', '.jpeg', '.PNG', '.JPG', '.JPEG'],
    excludedExtensions: ['.svg', '.SVG']
};

// Utility functions
const log = {
    info: (msg) => console.log(`${colors.blue}[INFO]${colors.reset} ${msg}`),
    success: (msg) => console.log(`${colors.green}[SUCCESS]${colors.reset} ${msg}`),
    warning: (msg) => console.log(`${colors.yellow}[WARNING]${colors.reset} ${msg}`),
    error: (msg) => console.log(`${colors.red}[ERROR]${colors.reset} ${msg}`)
};

/**
 * Check if sharp is installed
 */
function checkSharp() {
    try {
        require.resolve('sharp');
        return true;
    } catch (e) {
        return false;
    }
}

/**
 * Find all files in directory and subdirectories
 */
function findFiles(inputDir) {
    const files = {
        toConvert: [],
        toCopy: []
    };
    
    function scanDirectory(dir) {
        const items = fs.readdirSync(dir);
        
        for (const item of items) {
            const fullPath = path.join(dir, item);
            const stat = fs.statSync(fullPath);
            
            if (stat.isDirectory()) {
                scanDirectory(fullPath);
            } else if (stat.isFile()) {
                const ext = path.extname(item);
                // Check if it's a supported image format for conversion
                if (config.supportedExtensions.includes(ext) && !config.excludedExtensions.includes(ext)) {
                    files.toConvert.push(fullPath);
                } else {
                    // Copy all other files as-is (including SVG files)
                    files.toCopy.push(fullPath);
                }
            }
        }
    }
    
    scanDirectory(inputDir);
    return files;
}

/**
 * Create output directory structure
 */
function createOutputStructure(inputDir, outputDir, imagePath) {
    const relativePath = path.relative(inputDir, imagePath);
    const outputSubdir = path.join(outputDir, path.dirname(relativePath));
    
    if (!fs.existsSync(outputSubdir)) {
        fs.mkdirSync(outputSubdir, { recursive: true });
    }
    
    return outputSubdir;
}

/**
 * Convert a single image to WebP
 */
async function convertImage(inputPath, outputPath, quality) {
    try {
        await sharp(inputPath)
            .webp({ quality: quality })
            .toFile(outputPath);
        return true;
    } catch (error) {
        log.error(`Failed to convert ${path.basename(inputPath)}: ${error.message}`);
        return false;
    }
}

/**
 * Copy a file as-is to the output directory
 */
function copyFile(inputPath, outputPath) {
    try {
        // Create output directory if it doesn't exist
        const outputDir = path.dirname(outputPath);
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }
        
        // Copy the file
        fs.copyFileSync(inputPath, outputPath);
        return true;
    } catch (error) {
        log.error(`Failed to copy ${path.basename(inputPath)}: ${error.message}`);
        return false;
    }
}

/**
 * Show dry run results
 */
function showDryRun(inputDir, outputDir, files) {
    log.info('Dry run - files that would be processed:');
    console.log('');
    
    if (files.toConvert.length > 0) {
        console.log('Files to convert to WebP:');
        files.toConvert.forEach(imagePath => {
            const relativePath = path.relative(inputDir, imagePath);
            const outputPath = path.join(outputDir, relativePath.replace(/\.[^/.]+$/, '.webp'));
            console.log(`  ${imagePath} -> ${outputPath}`);
        });
        console.log('');
    }
    
    if (files.toCopy.length > 0) {
        console.log('Files to copy as-is:');
        files.toCopy.forEach(filePath => {
            const relativePath = path.relative(inputDir, filePath);
            const outputPath = path.join(outputDir, relativePath);
            console.log(`  ${filePath} -> ${outputPath}`);
        });
        console.log('');
    }
    
    log.info(`Total files to convert: ${files.toConvert.length}`);
    log.info(`Total files to copy: ${files.toCopy.length}`);
}

/**
 * Show usage information
 */
function showUsage() {
    console.log('Usage: node convert-to-webp.js <input_directory> <output_directory> [options]');
    console.log('');
    console.log('Arguments:');
    console.log('  input_directory    Directory containing images to convert');
    console.log('  output_directory   Directory for converted WebP images');
    console.log('');
    console.log('Options:');
    console.log('  --quality N        WebP quality (1-100, default: 80)');
    console.log('  --dry-run          Show what would be converted without actually converting');
    console.log('  --verbose          Verbose output');
    console.log('  --help             Show this help message');
    console.log('');
    console.log('Supported formats: PNG, JPEG, JPG (case insensitive)');
    console.log('Excluded formats: SVG (will be skipped)');
    console.log('');
    console.log('Examples:');
    console.log('  node convert-to-webp.js ./images ./webp_images');
    console.log('  node convert-to-webp.js ./images ./webp_images --quality 90');
    console.log('  node convert-to-webp.js ./images ./webp_images --dry-run');
    console.log('');
    console.log('Note: Make sure to install sharp first:');
    console.log('  npm install sharp');
}

/**
 * Parse command line arguments
 */
function parseArgs() {
    const args = process.argv.slice(2);
    const result = {
        inputDir: null,
        outputDir: null,
        quality: 80,
        dryRun: false,
        verbose: false,
        help: false
    };
    
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        
        switch (arg) {
            case '--quality':
                result.quality = parseInt(args[++i]);
                if (isNaN(result.quality) || result.quality < 1 || result.quality > 100) {
                    log.error('Quality must be a number between 1 and 100');
                    process.exit(1);
                }
                break;
            case '--dry-run':
                result.dryRun = true;
                break;
            case '--verbose':
                result.verbose = true;
                break;
            case '--help':
                result.help = true;
                break;
            default:
                if (arg.startsWith('-')) {
                    log.error(`Unknown option: ${arg}`);
                    showUsage();
                    process.exit(1);
                } else if (!result.inputDir) {
                    result.inputDir = arg;
                } else if (!result.outputDir) {
                    result.outputDir = arg;
                } else {
                    log.error('Too many arguments');
                    showUsage();
                    process.exit(1);
                }
                break;
        }
    }
    
    return result;
}

/**
 * Main function
 */
async function main() {
    const args = parseArgs();
    
    if (args.help) {
        showUsage();
        return;
    }
    
    if (!args.inputDir || !args.outputDir) {
        log.error('Missing required arguments');
        showUsage();
        process.exit(1);
    }
    
    // Check if sharp is installed
    if (!checkSharp()) {
        log.error('Sharp library is not installed');
        console.log('');
        console.log('Please install sharp first:');
        console.log('  npm install sharp');
        process.exit(1);
    }
    
    // Validate input directory
    if (!fs.existsSync(args.inputDir)) {
        log.error(`Input directory '${args.inputDir}' does not exist`);
        process.exit(1);
    }
    
    if (!fs.statSync(args.inputDir).isDirectory()) {
        log.error(`'${args.inputDir}' is not a directory`);
        process.exit(1);
    }
    
    // Convert to absolute paths
    const inputDir = path.resolve(args.inputDir);
    const outputDir = path.resolve(args.outputDir);
    
    log.info(`Input directory: ${inputDir}`);
    log.info(`Output directory: ${outputDir}`);
    log.info(`Quality: ${args.quality}`);
    
    // Find all files
    log.info('Scanning for files...');
    const files = findFiles(inputDir);
    
    if (files.toConvert.length === 0 && files.toCopy.length === 0) {
        log.warning('No files found in the input directory');
        return;
    }
    
    log.info(`Found ${files.toConvert.length} images to convert`);
    log.info(`Found ${files.toCopy.length} files to copy as-is`);
    
    // Show dry run if requested
    if (args.dryRun) {
        showDryRun(inputDir, outputDir, files);
        return;
    }
    
    // Create output directory
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }
    
    // Process files
    let convertedSuccessful = 0;
    let convertedFailed = 0;
    let copiedSuccessful = 0;
    let copiedFailed = 0;
    
    log.info('Starting processing...');
    console.log('');
    
    // Convert images to WebP
    if (files.toConvert.length > 0) {
        log.info('Converting images to WebP...');
        for (let i = 0; i < files.toConvert.length; i++) {
            const imagePath = files.toConvert[i];
            const filename = path.basename(imagePath);
            
            process.stdout.write(`[${i + 1}/${files.toConvert.length}] Converting: ${filename} ... `);
            
            // Create output directory structure
            const outputSubdir = createOutputStructure(inputDir, outputDir, imagePath);
            
            // Generate output filename
            const relativePath = path.relative(inputDir, imagePath);
            const outputFilename = relativePath.replace(/\.[^/.]+$/, '.webp');
            const outputPath = path.join(outputDir, outputFilename);
            
            // Convert the image
            const success = await convertImage(imagePath, outputPath, args.quality);
            
            if (success) {
                log.success('✓');
                convertedSuccessful++;
                if (args.verbose) {
                    log.info(`Converted: ${filename} -> ${path.basename(outputPath)}`);
                }
            } else {
                log.error('✗');
                convertedFailed++;
            }
        }
        console.log('');
    }
    
    // Copy other files as-is
    if (files.toCopy.length > 0) {
        log.info('Copying other files as-is...');
        for (let i = 0; i < files.toCopy.length; i++) {
            const filePath = files.toCopy[i];
            const filename = path.basename(filePath);
            
            process.stdout.write(`[${i + 1}/${files.toCopy.length}] Copying: ${filename} ... `);
            
            // Generate output path
            const relativePath = path.relative(inputDir, filePath);
            const outputPath = path.join(outputDir, relativePath);
            
            // Copy the file
            const success = copyFile(filePath, outputPath);
            
            if (success) {
                log.success('✓');
                copiedSuccessful++;
                if (args.verbose) {
                    log.info(`Copied: ${filename}`);
                }
            } else {
                log.error('✗');
                copiedFailed++;
            }
        }
        console.log('');
    }
    
    // Summary
    console.log('');
    log.info('Processing complete!');
    log.success(`Successfully converted: ${convertedSuccessful}`);
    if (convertedFailed > 0) {
        log.error(`Failed conversions: ${convertedFailed}`);
    }
    log.success(`Successfully copied: ${copiedSuccessful}`);
    if (copiedFailed > 0) {
        log.error(`Failed copies: ${copiedFailed}`);
    }
    log.info(`Output directory: ${outputDir}`);
}

// Run the main function
if (require.main === module) {
    main().catch(error => {
        log.error(`Unexpected error: ${error.message}`);
        process.exit(1);
    });
}

module.exports = { main, convertImage, copyFile, findFiles };

