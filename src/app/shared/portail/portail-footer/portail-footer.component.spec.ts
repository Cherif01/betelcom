import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PortailFooterComponent } from './portail-footer.component';

describe('PortailFooterComponent', () => {
  let component: PortailFooterComponent;
  let fixture: ComponentFixture<PortailFooterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PortailFooterComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PortailFooterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
