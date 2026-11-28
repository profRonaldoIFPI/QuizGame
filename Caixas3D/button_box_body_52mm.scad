// Corpo da caixa de botão arcade (versão paramétrica baseada em button_box_body.stl)
// Padrão configurado para botões de 52 mm de profundidade com +6 mm de folga para fios
// e montagem traseira para conector P10 fêmea.

/* [Dimensões do Botão e Folga] */
// Profundidade do botão abaixo da tampa (mm)
button_depth = 52;
// Folga extra para fios e terminais (mm)
wire_clearance = 6;
// Espessura total da tampa button_box_lid.stl (mm)
lid_thickness = 6;

/* [Dimensões da Caixa] */
// Largura externa da caixa (mm)
box_width = 80;
// Profundidade externa da caixa (mm)
box_depth = 80;
// Espessura das paredes laterais (mm)
wall_thickness = 10;
// Espessura do fundo (mm)
floor_thickness = 4;
// Raio externo dos cantos (mm)
outer_corner_radius = 10;
// Raio interno dos cantos (mm)
inner_corner_radius = 8;
// Chanfro de 45 graus no fundo interno (mm)
floor_chamfer = 1;

/* [Furos dos Parafusos da Tampa] */
// Distância do centro até cada furo no eixo X e Y (mm)
screw_hole_offset = 30;
// Diâmetro dos furos dos parafusos (mm)
screw_hole_diameter = 3.3;
// Profundidade dos furos a partir do topo (mm)
screw_hole_depth = 10;

/* [Conector P10 Fêmea (parede +Y)] */
// Diâmetro do furo para a rosca de 9,5 mm (+0,3 mm de folga para impressão FDM) (mm)
jack_hole_diameter = 9.8;
// Espessura da parede traseira na área de montagem (7,2 mm rosca - 3,2 mm parede = 4,0 mm livres) (mm)
jack_wall_thickness = 3.2;
// Largura da faixa afinada entre os pilares dos parafusos (±24 mm deixa 4 mm ao redor dos furos) (mm)
jack_bay_width = 48;
// Raio interno dos cantos laterais da faixa afinada (deixa 44 mm planos úteis) (mm)
jack_bay_corner_radius = 2;
// Altura do centro do furo P10 a partir da base Z=0 (16 mm = 4 mm fundo + 10,3 mm corpo + 1,7 mm folga) (mm)
jack_hole_z = 16;
// Deslocamento lateral do furo P10 no eixo X (0 = centralizado) (mm)
jack_hole_x = 0;

/* [Qualidade da Malha] */
$fn = 64;

/* [Dimensões Calculadas] */
// Altura interna da cavidade do corpo (52 mm no padrão; 58 mm totais até o topo da tampa)
internal_height = button_depth + wire_clearance - lid_thickness;
// Altura externa total do corpo (56 mm no padrão)
total_height = floor_thickness + internal_height;

function body_total_height() = total_height;
function body_floor_thickness() = floor_thickness;
function body_box_depth() = box_depth;
function body_jack_wall_thickness() = jack_wall_thickness;
function body_jack_hole_x() = jack_hole_x;
function body_jack_hole_z() = jack_hole_z;
function body_button_depth() = button_depth;

module rounded_rect(w, d, r) {
    dx = w / 2 - r;
    dy = d / 2 - r;
    hull() {
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * dx, sy * dy])
                circle(r = r);
        }
    }
}

module inner_cavity() {
    iw = box_width - 2 * wall_thickness;
    id = box_depth - 2 * wall_thickness;

    union() {
        // Chanfro de 45 graus na base da cavidade interna
        hull() {
            translate([0, 0, floor_thickness])
                linear_extrude(height = 0.001)
                    rounded_rect(iw - 2 * floor_chamfer, id - 2 * floor_chamfer, inner_corner_radius - floor_chamfer);
            translate([0, 0, floor_thickness + floor_chamfer])
                linear_extrude(height = 0.001)
                    rounded_rect(iw, id, inner_corner_radius);
        }

        // Cavidade vertical até o topo
        translate([0, 0, floor_thickness + floor_chamfer - 0.001])
            linear_extrude(height = total_height - floor_thickness - floor_chamfer + 1.001)
                rounded_rect(iw, id, inner_corner_radius);
    }
}

module rear_wall_bay() {
    y_back = box_depth / 2 - jack_wall_thickness;
    y_start = box_depth / 2 - wall_thickness - 4;
    r = jack_bay_corner_radius;
    dx = jack_bay_width / 2 - r;

    // Afinamento uniforme de toda a altura da parede +Y entre os pilares dos parafusos
    translate([0, 0, floor_thickness])
        linear_extrude(height = total_height - floor_thickness + 1)
            hull() {
                for (sx = [-1, 1]) {
                    translate([sx * dx, y_back - r])
                        circle(r = r);
                    translate([sx * dx, y_start + r])
                        circle(r = r);
                }
            }
}

module p10_jack_hole() {
    translate([jack_hole_x, box_depth / 2 - jack_wall_thickness - 1, jack_hole_z])
        rotate([-90, 0, 0])
            cylinder(h = jack_wall_thickness + 2, d = jack_hole_diameter);
}

module button_box_body() {
    difference() {
        // Bloco externo com cantos arredondados
        linear_extrude(height = total_height)
            rounded_rect(box_width, box_depth, outer_corner_radius);

        // Cavidade interna
        inner_cavity();

        // Faixa afinada na parede traseira (+Y) para acomodar a rosca e base do P10
        rear_wall_bay();

        // Furo redondo para conector P10 fêmea na parede traseira (+Y)
        p10_jack_hole();

        // 4 furos de parafuso nos cantos superiores
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * screw_hole_offset, sy * screw_hole_offset, total_height - screw_hole_depth])
                cylinder(h = screw_hole_depth + 1, d = screw_hole_diameter);
        }
    }
}

button_box_body();
